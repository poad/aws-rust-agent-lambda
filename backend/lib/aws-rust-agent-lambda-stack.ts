import { compileBundles } from './process/setup.js';

import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as deployment from 'aws-cdk-lib/aws-s3-deployment';
import * as cdk from 'aws-cdk-lib/core';
import { RustFunction } from 'cargo-lambda-cdk';
import { Construct } from 'constructs';

interface AwsRustAgentLambdaStackProps extends cdk.StackProps {
  readonly applicationInferenceProfileArn?: string;
}

export class AwsRustAgentLambdaStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: AwsRustAgentLambdaStackProps) {
    super(scope, id, props);

    const { applicationInferenceProfileArn } = props ?? {};

    const s3bucket = new s3.Bucket(this, 'S3Bucket', {
      bucketName: 'aws-rust-agent-lambda-assets',
      versioned: false,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      accessControl: s3.BucketAccessControl.PRIVATE,
      publicReadAccess: false,
      encryption: s3.BucketEncryption.S3_MANAGED,
    });

    compileBundles();

    const deployRole = new iam.Role(this, 'DeployWebsiteRole', {
      roleName: `aws-rust-agent-lambda-assets-deploy-role`,
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      inlinePolicies: {
        's3-policy': new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ['s3:*'],
              resources: [`${s3bucket.bucketArn}/`, `${s3bucket.bucketArn}/*`],
            }),
          ],
        }),
      },
    });

    const cfFunction = new cloudfront.Function(this, 'WebsiteIndexPageForwardFunction', {
      functionName: 'rust-agent-index-forward',
      code: cloudfront.FunctionCode.fromFile({
        filePath: 'function/index.js',
      }),
      runtime: cloudfront.FunctionRuntime.JS_2_0,
    });

    const functionAssociations = [
      {
        eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
        function: cfFunction,
      },
    ];

    const oac = new cloudfront.S3OriginAccessControl(this, 'OriginAccessControl', {
      originAccessControlName: 'OAC for S3 (laws-rust-agent-lambda)',
      signing: cloudfront.Signing.SIGV4_NO_OVERRIDE,
    });

    const functionName = 'aws-rust-agent-lambda';
    const logGroup = new logs.LogGroup(this, 'LambdaFunctionLogGroup', {
      logGroupName: `/aws/lambda/${functionName}`,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      retention: logs.RetentionDays.ONE_DAY,
    });

    const fn = new RustFunction(this, 'Rust function', {
      functionName,
      manifestPath: './lambda/Cargo.toml',
      architecture: lambda.Architecture.ARM_64,
      environment: {
        RUST_BACKTRACE: '1',
        BEDROCK_MODEL:
          applicationInferenceProfileArn ??
          `arn:aws:bedrock:us-west-2:${this.account}:application-inference-profile/rt4htt3hxwog`,
      },
      timeout: cdk.Duration.minutes(2),
      role: new iam.Role(this, 'LambdaFunctionExecutionRole', {
        roleName: `${functionName}-execution-role`,
        assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
        managedPolicies: [
          iam.ManagedPolicy.fromAwsManagedPolicyName('AWSLambdaExecute'),
          iam.ManagedPolicy.fromAwsManagedPolicyName('CloudFrontReadOnlyAccess'),
        ],
        inlinePolicies: {
          'bedrock-policy': new iam.PolicyDocument({
            statements: [
              new iam.PolicyStatement({
                effect: iam.Effect.ALLOW,
                sid: 'InvokeApplicationInferenceProfile',
                actions: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'],
                resources: [
                  `arn:aws:bedrock:${this.region}:${this.account}:application-inference-profile/rt4htt3hxwog`,
                ],
              }),
              new iam.PolicyStatement({
                effect: iam.Effect.ALLOW,
                sid: 'InvokeUnderlyingModelViaProfileOnly',
                actions: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'],
                resources: [
                  'arn:aws:bedrock:*::foundation-model/*',
                  `arn:aws:bedrock:*:${this.account}:application-inference-profile/*`,
                ],
                conditions: {
                  ArnEquals: {
                    'bedrock:InferenceProfileArn': `arn:aws:bedrock:us-west-2:${this.account}:application-inference-profile/rt4htt3hxwog`,
                  },
                },
              }),
            ],
          }),
          'log-policy': new iam.PolicyDocument({
            statements: [
              new iam.PolicyStatement({
                effect: iam.Effect.ALLOW,
                sid: 'InvokeApplicationInferenceProfile',
                actions: ['logs:PutLogEvents'],
                resources: [logGroup.logGroupArn],
              }),
            ],
          }),
        },
      }),
      logGroup,
      loggingFormat: lambda.LoggingFormat.JSON,
      applicationLogLevelV2: lambda.ApplicationLogLevel.DEBUG,
    });

    const functionUrl = new lambda.FunctionUrl(this, 'FunctionUrl', {
      function: fn,
      authType: lambda.FunctionUrlAuthType.AWS_IAM,
      invokeMode: lambda.InvokeMode.RESPONSE_STREAM,
    });

    // OAC for Lambda
    const cf = new cloudfront.Distribution(this, 'CloudFront', {
      comment: 'Example Rust Agent Lambda',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(s3bucket, {
          originAccessControl: oac,
        }),
        compress: true,
        functionAssociations,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      additionalBehaviors: {
        '/api/*': {
          origin: origins.FunctionUrlOrigin.withOriginAccessControl(functionUrl, {
            originId: 'api',
            readTimeout: cdk.Duration.minutes(2),
          }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
          originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
          responseHeadersPolicy: new cloudfront.ResponseHeadersPolicy(
            this,
            'ResponseHeadersPolicy',
            {
              corsBehavior: {
                accessControlAllowOrigins: [
                  'http://localhost:3000',
                  'http://localhost:4173',
                  'http://localhost:5173',
                ],
                accessControlAllowHeaders: ['*'],
                accessControlAllowMethods: ['ALL'],
                accessControlAllowCredentials: false,
                originOverride: true,
              },
            },
          ),
        },
      },
      httpVersion: cloudfront.HttpVersion.HTTP2,
    });

    new deployment.BucketDeployment(this, 'DeployWebsite', {
      sources: [deployment.Source.asset(`${process.cwd()}/../frontend/dist/client`)],
      destinationBucket: s3bucket,
      destinationKeyPrefix: '/',
      exclude: ['.DS_Store', '*/.DS_Store'],
      prune: true,
      retainOnDelete: false,
      role: deployRole,
      distribution: cf,
      distributionPaths: ['/*'],
    });

    s3bucket.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: 'AllowCloudFrontServicePrincipalReadOnly',
        effect: iam.Effect.ALLOW,
        principals: [new iam.ServicePrincipal('cloudfront.amazonaws.com')],
        actions: ['s3:GetObject'],
        resources: [`${s3bucket.bucketArn}/*`],
        conditions: {
          StringEquals: {
            'AWS:SourceArn': `arn:aws:cloudfront::${this.account}:distribution/${cf.distributionId}`,
          },
        },
      }),
    );
  }
}
