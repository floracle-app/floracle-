// Removes the iOS push entitlement that expo-notifications adds. Free Apple "Personal Team"
// accounts can't sign it. Delete this plugin once the app is on a paid Apple Developer account.
const { withEntitlementsPlist } = require("expo/config-plugins");

module.exports = (config) =>
  withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults["aps-environment"];
    return cfg;
  });
