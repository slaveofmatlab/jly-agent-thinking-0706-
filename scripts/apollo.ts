import { CtripApolloClient } from "@lvgithub/ctrip-apollo-client";

const apolloHost =
  process.env.apollo_domain ?? "http://apolloconfig.test.tezign.com";

const apollo = new CtripApolloClient({
  appId: "jly-agreement",
  configPath: "./.apolloConfig/apolloConfig.json",
  configServerUrl: apolloHost,
  namespaceList: ["application", "devops.ops.kvstore", "devops.ops.rpc"],
});

let initialized = false;

export async function getApolloClient(): Promise<typeof apollo> {
  if (!initialized) {
    await apollo.init();
    initialized = true;
  }
  return apollo;
}
