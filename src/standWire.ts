import { xchacha20poly1305 } from '@noble/ciphers/chacha';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, hexToBytes, utf8ToBytes, bytesToUtf8 } from '@noble/ciphers/utils';

export const pairingChars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const standPort = 8790;
export type Pair = { ip:string; code:string };
export type SlotChoice = { branch:number; service:number; doctor:number; day:string; time:string };
export type StandQuery =
  | { action:'branches'; refresh?:boolean }
  | { action:'services'; branch:number; refresh?:boolean }
  | { action:'staff'; branch:number; service:number; refresh?:boolean }
  | { action:'times'; branch:number; service:number; doctor:number; day?:string }
  | ({ action:'trial' } & SlotChoice) | {action:'status'};

export function privateIP(ip:string): boolean {
  const parts=ip.split('.');
  if (parts.length!==4 || parts.some(x=>! /^(0|[1-9]\d{0,2})$/.test(x)||Number(x)>255)) return false;
  const [a,b,,d]=parts.map(Number);
  if (d===0 || d===255) return false;
  return a===10 || (a===192 && b===168) || (a===172 && b>=16 && b<=31);
}

export function parsePair(text:string):Pair | null {
  const m=/^MYDOC1:([0-9.]{7,15}):([A-Z2-9]{20})$/.exec(text.trim().toUpperCase().replace(/[\s-]/g,''));
  if (!m || !privateIP(m[1]) || !Array.from(m[2]).every(c=>pairingChars.includes(c))) return null;
  return {ip:m[1],code:m[2]};
}

function key(pair:Pair, direction:'in'|'out') {
  return sha256(utf8ToBytes('mydoc-test-catalog/1/'+direction+'/'+pair.ip+'/'+pair.code));
}
export function seal(pair:Pair,direction:'in'|'out',nonce:Uint8Array,data:unknown) {
  const box=xchacha20poly1305(key(pair,direction),nonce);
  return bytesToHex(nonce)+bytesToHex(box.encrypt(utf8ToBytes(JSON.stringify(data))));
}
export function openPacket(pair:Pair,direction:'in'|'out',packet:string):unknown {
  if (typeof packet!=='string' || packet.length<82 || packet.length>1_000_000 || packet.length%2 || /[^a-f0-9]/.test(packet)) throw Error('Invalid packet');
  const nonce=hexToBytes(packet.slice(0,48));
  const box=xchacha20poly1305(key(pair,direction),nonce);
  return JSON.parse(bytesToUtf8(box.decrypt(hexToBytes(packet.slice(48)))));
}
