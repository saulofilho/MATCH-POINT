// The camera. Metres on the court to units on the picture, measured on the reference:
// x runs along the net (down and right), y along the court (up and right), z is up.
export const X = [42.5, 18.5], Y = [26.5, -13.4], Z = 50;
// One metre of height throws this much shadow on the ground.
export const SUN = [34, -4];
export const sx = (x, y) => X[0] * x + Y[0] * y;
export const sy = (x, y, z = 0) => X[1] * x + Y[1] * y - Z * z;
export const shx = (x, y, z) => sx(x, y) + SUN[0] * z;
export const shy = (x, y, z) => sy(x, y) + SUN[1] * z;
const DET = X[0] * Y[1] - Y[0] * X[1];
export const unproject = (px, py) => [(Y[1] * px - Y[0] * py) / DET, (X[0] * py - X[1] * px) / DET];
