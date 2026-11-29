import Phaser from 'phaser';

/**
 * La gourmandise d'une vidéo de goûter, détourée, qui peut sortir de sa case de BD (DU.11).
 *
 * Les vidéos de goûter « détourées » sont deux fois plus hautes que larges : en haut l'image,
 * en bas le masque de la gourmandise (blanc = gourmandise, noir = fond), calculé image par image
 * une fois pour toutes. La case montre le milieu de l'image ; ce calque-ci, posé par-dessus le
 * cadre, redessine la gourmandise seule sur toute la vidéo : là où elle dépasse de la case, elle
 * passe devant le trait du cadre. Il lit la même vidéo que la case, il reste donc calé sur elle.
 */

/** Part de la vidéo cachée de chaque côté de la case, où la gourmandise peut déborder. */
export const DEBORD_GOURMANDISE = 0.12;

const CLE_SHADER = 'gourmandise-detouree';

const FRAGMENT = `
precision mediump float;
uniform sampler2D iChannel0;
uniform vec2 resolution;
varying vec2 fragCoord;
void main() {
  vec2 uv = fragCoord / resolution.xy;
  uv.y = 1.0 - uv.y;
  vec3 couleur = texture2D(iChannel0, vec2(uv.x, uv.y * 0.5)).rgb;
  float masque = texture2D(iChannel0, vec2(uv.x, 0.5 + uv.y * 0.5)).r;
  // La vidéo coupe parfois la gourmandise à son bord : on l'efface en douceur juste avant.
  float bord = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float a = masque * smoothstep(0.004, 0.035, bord);
  gl_FragColor = vec4(couleur * a, a);
}
`;

/**
 * Le calque de la gourmandise, de `cote` px de côté, centré en (0, 0), ou `null` sans WebGL (la
 * gourmandise reste alors dans sa case). À appeler quand la vidéo a sa première image.
 */
export function calqueGourmandise(
  scene: Phaser.Scene,
  video: Phaser.GameObjects.Video,
  cote: number,
): Phaser.GameObjects.Shader | null {
  if (scene.sys.game.renderer.type !== Phaser.WEBGL) return null;
  const texture = video.texture?.key;
  if (!texture || !scene.textures.exists(texture)) return null;
  const cache = scene.cache.shader;
  if (!cache.has(CLE_SHADER))
    cache.add(CLE_SHADER, new Phaser.Display.BaseShader(CLE_SHADER, FRAGMENT));
  return scene.add.shader(CLE_SHADER, 0, 0, cote, cote, [texture]);
}
