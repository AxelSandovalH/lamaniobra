import { CHAINS, type Landmark, type Side, type SideChain } from "../pose/landmarks";
import { angleDeg, tiltFromHorizontalDeg, toPx, type Vec2 } from "../pose/geometry";

const MIN_VISIBILITY = 0.5;
/** El lado lejano suele verse a medias de perfil; se acepta con menos confianza. */
const MIN_VISIBILITY_FAR = 0.3;

export type Joint = keyof SideChain;

/** Lectura de una pose en píxeles. Las distancias se normalizan con el largo del torso. */
export class Body {
  readonly side: Side;
  readonly ch: SideChain;

  constructor(
    private readonly lm: Landmark[],
    private readonly width: number,
    private readonly height: number,
  ) {
    const score = (s: Side) =>
      Object.values(CHAINS[s]).reduce((acc: number, i: number) => acc + (lm[i]?.visibility ?? 0), 0);
    this.side = score("left") >= score("right") ? "left" : "right";
    this.ch = CHAINS[this.side];
  }

  private get far(): SideChain {
    return CHAINS[this.side === "left" ? "right" : "left"];
  }

  sees(...joints: Joint[]): boolean {
    return joints.every((j) => (this.lm[this.ch[j]]?.visibility ?? 0) >= MIN_VISIBILITY);
  }

  seesFar(...joints: Joint[]): boolean {
    return joints.every((j) => (this.lm[this.far[j]]?.visibility ?? 0) >= MIN_VISIBILITY_FAR);
  }

  at(j: Joint): Vec2 {
    return toPx(this.lm[this.ch[j]], this.width, this.height);
  }

  atFar(j: Joint): Vec2 {
    return toPx(this.lm[this.far[j]], this.width, this.height);
  }

  /** Punto por índice de MediaPipe, o null si no se ve. */
  point(i: number): Vec2 | null {
    return (this.lm[i]?.visibility ?? 0) >= MIN_VISIBILITY ? toPx(this.lm[i], this.width, this.height) : null;
  }

  angle(a: Joint, b: Joint, c: Joint): number {
    return angleDeg(this.at(a), this.at(b), this.at(c));
  }

  angleFar(a: Joint, b: Joint, c: Joint): number {
    return angleDeg(this.atFar(a), this.atFar(b), this.atFar(c));
  }

  get torso(): number {
    const s = this.at("shoulder");
    const h = this.at("hip");
    return Math.max(1e-6, Math.hypot(s.x - h.x, s.y - h.y));
  }

  /** Inclinación del torso respecto a la horizontal: 0 acostado, 90 vertical. */
  get torsoTilt(): number {
    return tiltFromHorizontalDeg(this.at("shoulder"), this.at("hip"));
  }

  /** Cuánto está `a` por encima de `b`, en torsos (negativo = por debajo). */
  above(a: Joint, b: Joint): number {
    return (this.at(b).y - this.at(a).y) / this.torso;
  }
}
