// gridfs.js
const mongoose = require('mongoose');
let bucket;

function initGridFS() {
  if (!bucket) {
    const db = mongoose.connection.db;
    const { GridFSBucket } = require('mongodb');
    bucket = new GridFSBucket(db, { bucketName: 'uploads' }); // ชื่อคอลเลกชันไฟล์
    console.log('GridFS bucket ready');
  }
}

function getBucket() {
  if (!bucket) initGridFS();
  return bucket;
}

module.exports = { getBucket };
