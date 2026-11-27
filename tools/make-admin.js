// Pakai: node tools/make-admin.js <username> "<Nama Tampil>" <level 1-3> <password>
// Hasilnya ditempel ke env ADMINS di Netlify (array JSON).
const crypto = require('crypto');
const [u, name, level, pass] = process.argv.slice(2);
if (!u || !name || !level || !pass) { console.log('Pakai: node tools/make-admin.js raka "Admin Raka" 3 PasswordKuat123'); process.exit(1); }
const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.scryptSync(pass, salt, 32).toString('hex');
console.log(JSON.stringify({ u, name, level: Number(level), salt, hash }));
