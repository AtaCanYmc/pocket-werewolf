import { ReactNode } from 'react';
import { RoleId } from '@/types/game';

/** Draws the right half and its mirror image, on a block 330 wide. */
const Mirrored = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="matrix(-1 0 0 1 330 0)">{children}</g>
  </>
);

const lines = (count: number, path: (i: number) => string) => Array.from({ length: count }, (_, i) => path(i)).join('');

/** Straight cuts from the center outward. The frame hides their ends. */
const rays = (x: number, y: number, count: number, from: number) => lines(count, i => {
  const angle = (i / count) * 2 * Math.PI;
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  return `M${(x + from * dx).toFixed(1)} ${(y + from * dy).toFixed(1)}L${(x + 460 * dx).toFixed(1)} ${(y + 460 * dy).toFixed(1)}`;
});

const Seer = () => (
  <>
    <path className="cut-line" d={lines(15, i => `M0 ${32 + i * 28}Q165 ${i < 7 ? -28 + i * 30 : 72 + i * 28} 330 ${32 + i * 28}`)} />
    <path className="cut-paper cut-edge" d="M30 227Q165 82 300 227Q165 372 30 227Z" />
    <circle className="cut-red" cx="165" cy="227" r="66" />
    <path className="cut-line" d={rays(165, 227, 28, 40).replace(/L[^M]+/g, '')} />
    <circle className="cut-paper" cx="165" cy="227" r="27" />
  </>
);

const Werewolf = () => (
  <>
    <path className="cut-line" d={rays(165, 235, 48, 60)} />
    <path className="cut-ink cut-gap" d="M165 138L118 128L82 38L58 160L18 232L52 236L34 296L78 290L104 350L132 408L165 426L198 408L226 350L252 290L296 296L278 236L312 232L272 160L248 38L212 128Z" />
    <Mirrored>
      <path className="cut-paper" d="M241 74L256 160L216 144Z" />
      <path className="cut-ink-line" d="M241 100L230 146M247 124L243 154" />
      <path className="cut-red cut-gap-thin" d="M186 232L252 200L240 236Q214 254 186 232Z" />
      <circle className="cut-paper" cx="224" cy="225" r="6" />
      <path className="cut-paper-line" d="M178 160L192 200M192 156L214 186M292 244L262 248M272 276L248 264M248 282L230 268M228 326L212 296M182 262L190 300" />
      <path className="cut-paper" d="M165 306L194 302L184 326L165 334Z" />
      <path className="cut-paper" d="M165 350L214 336L198 384L165 402Z" />
      <path className="cut-ink" d="M165 350L172 348L177 366L184 345L194 342L198 372L207 338L165 340ZM170 402L176 382L184 392Z" />
    </Mirrored>
  </>
);

const Doctor = () => (
  <>
    <path className="cut-line" d={lines(16, i => `M0 ${20 + i * 28}H330`)} />
    <path className="cut-paper" d="M165 20C80 60 34 150 34 250C34 350 90 420 165 440C240 420 296 350 296 250C296 150 250 60 165 20Z" />
    {/* A sprig in a mortar */}
    <path className="cut-edge cut-none" d="M150 258C148 200 142 140 150 62" />
    <path className="cut-ink" d="M148 214C108 216 84 192 78 160C116 158 142 178 148 214ZM146 164C112 160 96 138 96 108C126 112 146 132 146 164ZM150 188C186 184 204 160 206 130C174 134 152 154 150 188ZM147 136C176 128 188 108 186 82C162 90 146 108 147 136ZM150 92C136 78 136 58 150 40C164 58 164 78 150 92Z" />
    <path className="cut-paper-line" d="M88 168L136 202M104 118L138 152M198 140L158 178M180 92L154 124" />
    <path className="cut-ink cut-gap" d="M262 126L276 138L212 264L186 264Z" />
    <path className="cut-ink" d="M66 254H264V280H252C250 334 226 362 196 372V384H222V404H108V384H134V372C104 362 80 334 78 280H66Z" />
    <path className="cut-paper-line" d="M78 268H252M96 290C100 322 112 340 128 350M112 290C116 314 124 328 136 338" />
    <path className="cut-red" d="M165 292C178 312 188 324 188 338A23 23 0 0 1 142 338C142 324 152 312 165 292Z" />
  </>
);

const Villager = () => (
  <>
    <path className="cut-line" d={lines(12, i => `M${i * 30} 0V${150 + (i % 2) * 20}`)} />
    <path className="cut-paper cut-edge" d="M212 78A44 44 0 1 0 258 128A36 36 0 0 1 212 78Z" />
    {/* A house with one lit window */}
    <path className="cut-paper" d="M0 262C90 226 240 226 330 262V460H0Z" />
    <path className="cut-ink cut-gap" d="M80 130H110V210H80Z" />
    <path className="cut-ink cut-gap" d="M165 118L302 252L280 268H50L28 252Z" />
    <path className="cut-paper-line" d="M165 144L72 240M165 144L258 240M165 176L104 240M165 176L226 240M165 208L136 240M165 208L194 240" />
    <path className="cut-ink" d="M58 274H272V396H58Z" />
    <path className="cut-red" d="M88 292H152V366H88Z" />
    <path className="cut-gap cut-none" d="M120 292V366M88 326H152" />
    <path className="cut-paper" d="M190 396V320A26 26 0 0 1 242 320V396Z" />
    <path className="cut-ink-line" d="M206 304V396M226 304V396" />
    <circle className="cut-ink" cx="234" cy="354" r="4" />
    <path className="cut-line" d="M0 400Q165 380 330 400M0 418Q165 400 330 418M0 438Q165 422 330 438" />
  </>
);

/** Roles without a woodcut still show their painting. */
export const ROLE_CUTS: Partial<Record<RoleId, () => ReactNode>> = { Seer, Werewolf, Doctor, Villager };

/** The picture of a role. Secret: render it only for its owner, or once the role is public. */
export default function RoleCut({ role }: { role: RoleId }) {
  const Cut = ROLE_CUTS[role];
  return Cut && (
    <svg className="woodcut-role" viewBox="0 0 330 460" aria-hidden="true">
      <Cut />
      <rect className="cut-none cut-frame" x="4" y="4" width="322" height="452" />
    </svg>
  );
}
