import * as THREE from "./vendor/three.module.min.js";
import { TILES } from "./model.js";

const UP = new THREE.Vector3(0, 1, 0);

export function centerOf(tile) {
  const c = TILES.centers;
  return new THREE.Vector3(c[tile * 3], c[tile * 3 + 1], c[tile * 3 + 2]);
}

export function frameAt(center) {
  const east = Math.abs(center.y) > 0.999 ? new THREE.Vector3(1, 0, 0) : UP.clone().cross(center).normalize();
  return { east, north: center.clone().cross(east) };
}

export function centroid(path) {
  const sum = new THREE.Vector3();
  for (const tile of path) sum.add(centerOf(tile));
  return sum.lengthSq() > 0 ? sum.normalize() : new THREE.Vector3(0, 0, 1);
}
