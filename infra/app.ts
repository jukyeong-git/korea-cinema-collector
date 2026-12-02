import { App, Stack, Duration, CfnOutput, DefaultStackSynthesizer } from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";

const app = new App();
const stack = new Stack(app, "KoreaCinemaCollectorSeatsStack", {
  synthesizer: new DefaultStackSynthesizer({ qualifier: "krcinema" }),
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "ap-northeast-2" },
});
const tableArn = stack.formatArn({ service: "dynamodb", resource: "table", resourceName: "korea-cinema-alert" });
const provider = iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(stack, "ExistingGitHubOidc", stack.formatArn({ service: "iam", region: "", resource: "oidc-provider", resourceName: "token.actions.githubusercontent.com" }));
const runner = new iam.Role(stack, "GitHubRunner", {
  roleName: "korea-cinema-collector-seats-github",
  assumedBy: new iam.OpenIdConnectPrincipal(provider, { StringEquals: {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    // This repository uses GitHub's immutable subject IDs (queried via the OIDC customization API).
    "token.actions.githubusercontent.com:sub": "repo:jukyeong-git@206012346/korea-cinema-collector@1373957479:ref:refs/heads/main",
  } }),
  maxSessionDuration: Duration.hours(1),
});
runner.addToPolicy(new iam.PolicyStatement({ actions: ["dynamodb:GetItem", "dynamodb:BatchGetItem"], resources: [tableArn],
  conditions: { "ForAllValues:StringLike": { "dynamodb:LeadingKeys": ["STATE#seat_candidates", "SESSION#*", "SEATSTATE#*"] } } }));
runner.addToPolicy(new iam.PolicyStatement({ actions: ["dynamodb:PutItem"], resources: [tableArn],
  conditions: { "ForAllValues:StringEquals": { "dynamodb:LeadingKeys": ["STATE#seat_candidates"] } },
}));
new CfnOutput(stack, "GitHubRoleArn", { value: runner.roleArn });
