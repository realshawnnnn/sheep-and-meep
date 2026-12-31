module.exports = function withStickerVision(config) {
  // Expo prebuild applies this property to the app target and Podfile.properties.json.
  const target = config.ios?.deploymentTarget;
  if (!target || Number(target.split('.')[0]) < 17) {
    config.ios = { ...config.ios, deploymentTarget: '17.0' };
  }
  return config;
};
