// Metro 0.81 calls require('image-size')(pathOrBuffer). Version 2.x, which has the security fixes,
// only exports imageSize(buffer). Delete this folder once React Native ships a Metro that uses 2.x.
const fs = require('fs');
const { imageSize } = require('image-size-2');

module.exports = (input) => imageSize(typeof input === 'string' ? fs.readFileSync(input) : input);
