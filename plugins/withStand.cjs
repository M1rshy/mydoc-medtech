const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const { isIPv4 } = require('node:net');
const fs = require('node:fs/promises');
const path = require('node:path');

function networkXml(ip) {
  if(ip && !(isIPv4(ip) && /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip))) {
    throw Error('MYDOC_LAN_HOST must be one private IPv4 address');
  }
  const rule=ip ? '  <domain-config cleartextTrafficPermitted="true">\n' +
    '    <domain includeSubdomains="false">'+ip+'</domain>\n  </domain-config>\n' : '';
  return '<?xml version="1.0" encoding="utf-8"?>\n<network-security-config>\n' +
    '  <base-config cleartextTrafficPermitted="false" />\n'+rule+'</network-security-config>\n';
}

// Only the paired, authenticated local catalogue may use the private demo host.
// Do not allow arbitrary http domains or install a custom CA.
module.exports=function withStand(config) {
  const xml=networkXml(process.env.MYDOC_LAN_HOST);
  config=withAndroidManifest(config, cfg=>{
    const attrs=cfg.modResults.manifest.application[0].$;
    attrs['android:networkSecurityConfig']='@xml/mydoc_network';
    attrs['android:usesCleartextTraffic']='false';
    return cfg;
  });
  return withDangerousMod(config,['android',async cfg=>{
    const dir=path.join(cfg.modRequest.platformProjectRoot,'app','src','main','res','xml');
    await fs.mkdir(dir,{recursive:true});
    await fs.writeFile(path.join(dir,'mydoc_network.xml'),xml,'utf8');
    return cfg;
  }]);
};
module.exports.networkXml=networkXml;
