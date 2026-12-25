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

/** Closed circles around a point */
const rings = (x: number, y: number, count: number, from: number) => lines(count, i => {
  const r = from + i * 26;
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
});

/** The right half of a wolf's face, with one eye. A pale wolf has light and dark the other way round. */
const WolfFace = ({ isAsleep = false, isPale = false }: { isAsleep?: boolean; isPale?: boolean }) => {
  const [light, dark] = isPale ? ['cut-ink', 'cut-paper'] : ['cut-paper', 'cut-ink'];
  return (
    <>
      <path className={light} d="M241 74L256 160L216 144Z" />
      <path className={`${dark}-line`} d="M241 100L230 146M247 124L243 154" />
      {isAsleep ? <path className={`${light}-line`} d="M186 226Q216 256 252 214M204 240L198 254M222 242L224 256M240 232L248 244" /> : (
        <>
          <path className="cut-red cut-gap-thin" d="M186 232L252 200L240 236Q214 254 186 232Z" />
          <circle className={light} cx="224" cy="225" r="6" />
        </>
      )}
      <path className={`${light}-line`} d="M178 160L192 200M192 156L214 186M292 244L262 248M272 276L248 264M248 282L230 268M228 326L212 296M182 262L190 300" />
      <path className={light} d="M165 306L194 302L184 326L165 334Z" />
      {isAsleep ? <path className={`${light}-line`} d="M165 334V362Q186 378 210 352" /> : (
        <>
          <path className={light} d="M165 350L214 336L198 384L165 402Z" />
          <path className={dark} d="M165 350L172 348L177 366L184 345L194 342L198 372L207 338L165 340ZM170 402L176 382L184 392Z" />
        </>
      )}
    </>
  );
};
const WOLF_HALF = 'M165 138L212 128L248 38L272 160L312 232L278 236L296 296L252 290L226 350L198 408L165 426Z';
const WOLF = 'M165 138L118 128L82 38L58 160L18 232L52 236L34 296L78 290L104 350L132 408L165 426L198 408L226 350L252 290L296 296L278 236L312 232L272 160L248 38L212 128Z';
const MOON = 'M212 78A44 44 0 1 0 258 128A36 36 0 0 1 212 78Z';

const Werewolf = () => (
  <>
    <path className="cut-line" d={rays(165, 235, 48, 60)} />
    <path className="cut-ink cut-gap" d={WOLF} />
    <Mirrored><WolfFace /></Mirrored>
  </>
);

/** Pale, with blood on the chin that is not only from the prey */
const WhiteWolf = () => (
  <>
    <path className="cut-line" d={lines(24, i => `M0 ${10 + i * 20}H330`)} />
    <path className="cut-paper cut-edge" d={WOLF} />
    <Mirrored><WolfFace isPale /></Mirrored>
    <path className="cut-red cut-gap-thin" d="M150 392Q136 420 150 430Q164 420 150 392ZM178 396Q160 432 178 446Q196 432 178 396ZM206 372Q194 396 206 406Q218 396 206 372Z" />
  </>
);

/** Asleep under a red moon */
const DreamWolf = () => (
  <>
    <path className="cut-line" d={lines(17, i => `M0 ${22 + i * 28}Q82 ${4 + i * 28} 165 ${22 + i * 28}T330 ${22 + i * 28}`)} />
    <circle className="cut-paper" cx="160" cy="84" r="62" />
    <path className="cut-red" transform="translate(-56 -38)" d={MOON} />
    <g transform="translate(30 92) scale(.82)">
      <path className="cut-ink cut-gap" d={WOLF} />
      <Mirrored><WolfFace isAsleep /></Mirrored>
    </g>
  </>
);

/** One half is a neighbor, the other is not */
const ShadowWolf = () => (
  <>
    <path className="cut-line" d={rays(165, 235, 48, 60).split('M').filter(ray => Number(ray.split(' ')[0]) > 165).map(ray => `M${ray}`).join('')} />
    <path className="cut-ink cut-gap" d={WOLF_HALF} />
    <WolfFace />
    <path className="cut-paper cut-edge" d="M165 130C112 130 88 160 88 206L76 262L90 268C92 322 118 364 165 384Z" />
    <path className="cut-ink cut-gap" d="M22 172C70 152 112 146 165 146V62C116 62 98 84 92 136C64 142 40 152 22 172Z" />
    <path className="cut-paper-line" d="M165 124C140 124 116 126 98 130" />
    <path className="cut-ink-line" d="M108 208Q126 194 146 206M165 252L150 288H165M165 330Q136 332 116 306M104 262L116 270M102 276L112 284" />
    <circle className="cut-ink" cx="128" cy="226" r="8" />
    <path className="cut-edge cut-none" d="M165 62V426" />
  </>
);

/** Leads two others, in front of the red moon */
const AlphaWolf = () => (
  <>
    <path className="cut-line" d={lines(17, i => `M0 ${22 + i * 28}H330`)} />
    <circle className="cut-red cut-gap" cx="165" cy="172" r="136" />
    {[-52, 192].map(x => (
      <g key={x} transform={`translate(${x} 262) scale(.58)`}>
        <path className="cut-ink cut-gap" d={WOLF} />
        <Mirrored><WolfFace /></Mirrored>
      </g>
    ))}
    <g transform="translate(16 38) scale(.9)">
      <path className="cut-ink cut-gap" d={WOLF} />
      <Mirrored><WolfFace /></Mirrored>
      {/* An old scar */}
      <path className="cut-paper-line" d="M86 176L128 268M92 214L112 204M104 242L124 232" />
    </g>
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

/** One potion to save, one to kill */
const Witch = () => (
  <>
    <path className="cut-line" d={lines(12, i => `M${i * 30} 0Q${i * 30 + 36} 90 ${i * 30} 180T${i * 30} 360`)} />
    <circle className="cut-paper" cx="160" cy="84" r="60" />
    <path className="cut-ink" transform="translate(-56 -38)" d={MOON} />
    <path className="cut-ink" d="M0 366H330V460H0Z" />
    <path className="cut-paper-line" d="M20 392H140M170 392H310M40 418H230M256 418H300M20 440H110M140 440H310" />
    {[98, 232].map(x => (
      <g key={x} transform={`translate(${x} 34)`}>
        <path className="cut-ink cut-gap" d="M-26 112H26V136H20V212A60 60 0 1 1 -20 212V136H-26Z" />
        <path className="cut-paper-line" d="M-20 140H20" />
        <path className="cut-paper" d="M-46 262A48 48 0 0 1 -10 222V160H10V222A48 48 0 0 1 46 262Z" />
      </g>
    ))}
    <path className="cut-red" d="M50 302H146A48 48 0 0 1 50 302Z" />
    <circle className="cut-ink" cx="90" cy="278" r="7" />
    <circle className="cut-ink" cx="108" cy="289" r="5" />
    <path className="cut-paper-line" d="M216 312L248 340M248 312L216 340" />
  </>
);

/** A crossbow, drawn */
const Hunter = () => (
  <>
    <path className="cut-line" d={rays(165, 170, 40, 40)} />
    <path className="cut-paper" d="M165 20C60 100 20 170 20 240H112V460H218V240H310C310 170 270 100 165 20Z" />
    <path className="cut-none cut-edge" d="M40 216L165 268L290 216" />
    <path className="cut-ink cut-gap" d="M22 226C48 140 110 112 165 112C220 112 282 140 308 226L288 218C262 162 214 146 165 146C116 146 68 162 42 218Z" />
    <path className="cut-ink cut-gap" d="M145 130H185V326L212 348V362H185V398L204 440H126L145 398Z" />
    <path className="cut-paper-line" d="M165 290V392M156 408H174M152 422H178" />
    <path className="cut-paper" d="M158 84H172V268H158Z" />
    <path className="cut-ink" d="M162 84H168V262H162Z" />
    <path className="cut-red cut-gap" d="M165 22L194 96L165 82L136 96Z" />
  </>
);

/** A mirror that looks back */
const Sorceress = () => (
  <>
    <path className="cut-line" d={rings(165, 180, 12, 124)} />
    <path className="cut-ink cut-gap" d="M147 296H183L178 330L192 344L180 360L188 436H142L150 360L138 344L152 330Z" />
    <path className="cut-paper-line" d="M152 376H178M150 392H180M148 408H182" />
    <path className="cut-ink cut-gap" d="M165 18L182 50C240 58 278 112 278 180C278 252 232 308 165 308C98 308 52 252 52 180C52 112 90 58 148 50Z" />
    <ellipse className="cut-paper" cx="165" cy="180" rx="90" ry="106" />
    <path className="cut-ink-line" d="M165 92V116M126 102L136 124M204 102L194 124M94 126L110 144M236 126L220 144M165 268V244M126 258L136 236M204 258L194 236" />
    <path className="cut-ink" d="M80 180Q165 92 250 180Q165 268 80 180Z" />
    <circle className="cut-red" cx="165" cy="180" r="38" />
    <path className="cut-paper" d="M165 142Q182 180 165 218Q148 180 165 142Z" />
  </>
);

const Hood = () => (
  <>
    <path className="cut-ink cut-gap" d="M165 34C92 64 62 150 66 246C50 300 32 380 26 460H304C298 380 280 300 264 246C268 150 238 64 165 34Z" />
    <path className="cut-paper" d="M165 104C120 130 102 188 106 248C110 306 140 338 165 348C190 338 220 306 224 248C228 188 210 130 165 104Z" />
    <Mirrored><path className="cut-paper-line" d="M178 62C216 92 240 150 242 210M244 274C258 330 268 390 272 450M222 326C236 366 240 410 240 450" /></Mirrored>
  </>
);

/** Serves the wolves without knowing them */
const BlindMinion = () => (
  <>
    <path className="cut-line" d={lines(16, i => `M0 ${20 + i * 28}H330`)} />
    <Hood />
    <path className="cut-ink-line" d="M165 250L154 276H172" />
    <path className="cut-ink" d="M126 292Q165 312 204 292Q194 328 165 330Q136 328 126 292Z" />
    <path className="cut-paper-line" d="M148 298V324M165 300V328M182 298V324" />
    <path className="cut-red cut-gap" d="M92 188Q165 212 238 188V236Q165 260 92 236Z" />
    <path className="cut-gap-thin cut-none" d="M106 206Q140 220 176 218M130 236Q176 242 222 224" />
  </>
);

/** Knows them, and wears their sign */
const KnowingMinion = () => (
  <>
    <path className="cut-line" d={rays(165, 215, 44, 60)} />
    <Hood />
    <Mirrored>
      <path className="cut-ink" d="M174 222Q192 188 220 204Q210 236 174 222Z" />
      <circle className="cut-paper" cx="198" cy="212" r="8" />
      <path className="cut-ink-line" d="M176 194L214 178" />
      <path className="cut-paper-line" d="M210 350Q206 378 184 392" />
    </Mirrored>
    <path className="cut-ink-line" d="M165 226L154 264H172M130 300Q170 316 204 288" />
    <path className="cut-red cut-gap" d="M165 444L142 418L132 366L154 384H176L198 366L188 418Z" />
    <path className="cut-paper" d="M148 400L160 406L150 410ZM182 400L170 406L180 410Z" />
  </>
);

const Jester = () => (
  <>
    <path className="cut-line" d={lines(24, i => `M${i * 36 - 460} 460L${i * 36} 0M${i * 36} 460L${i * 36 - 460} 0`)} />
    <path className="cut-paper" d="M165 40C60 40 16 130 16 240C16 350 60 430 165 430C270 430 314 350 314 240C314 130 270 40 165 40Z" />
    <Mirrored><path className="cut-ink cut-gap" d="M165 372L196 388L214 372L228 400L254 392L256 424L286 430L276 460H165Z" /></Mirrored>
    <path className="cut-ink cut-gap" d="M98 200H232V268C232 326 196 372 165 384C134 372 98 326 98 268Z" />
    {/* The cap, one half inked */}
    <path className="cut-ink cut-gap" d="M165 216C132 206 112 214 96 226C96 186 78 170 40 208C28 128 96 66 165 112Z" />
    <path className="cut-paper cut-edge" d="M165 216C198 206 218 214 234 226C234 186 252 170 290 208C302 128 234 66 165 112Z" />
    <path className="cut-ink-line" d="M196 112L186 200M230 114L214 204M262 132L240 176" />
    <circle className="cut-ink cut-gap-thin" cx="38" cy="222" r="17" />
    <circle className="cut-ink cut-gap-thin" cx="292" cy="222" r="17" />
    <path className="cut-paper-line" d="M28 224H48M282 224H302" />
    <Mirrored><path className="cut-paper" d="M198 236L212 262L198 294L184 262Z" /></Mirrored>
    <path className="cut-paper-line" d="M165 268V298" />
    <path className="cut-red cut-gap-thin" d="M112 296Q165 330 218 296Q204 354 165 358Q126 354 112 296Z" />
  </>
);

/** A light that the storm has not put out */
const Survivor = () => (
  <>
    <path className="cut-line" d={lines(18, i => `M${i * 30} 0L${i * 30 - 170} 460`)} />
    <circle className="cut-paper" cx="165" cy="256" r="142" />
    <path className="cut-line" d={rays(165, 262, 24, 118).replace(/L[^M]+/g, '')} />
    <path className="cut-none cut-edge" d="M120 104A45 45 0 0 1 210 104" />
    <path className="cut-ink cut-gap" d="M140 92H190L240 146V166H226L240 352H256V384H232V400H98V384H74V352H90L104 166H90V146Z" />
    <path className="cut-paper" d="M122 180H208L220 338H110Z" />
    <path className="cut-paper-line" d="M112 146H218M92 368H238" />
    <path className="cut-red" d="M165 196C196 238 206 262 206 288A41 41 0 0 1 124 288C124 262 142 244 165 196Z" />
    <path className="cut-paper" d="M165 262C178 280 183 290 183 302A18 18 0 0 1 147 302C147 290 152 280 165 262Z" />
  </>
);

/** The blow meant for someone else */
const Bodyguard = () => (
  <>
    <path className="cut-line" d={rays(165, 235, 48, 60)} />
    <path className="cut-ink cut-gap" d="M165 46C206 76 254 84 300 78C306 222 272 346 165 420C58 346 24 222 30 78C76 84 124 76 165 46Z" />
    <path className="cut-paper-line" d="M165 74C202 98 238 106 278 102C280 218 250 322 165 390C80 322 50 218 52 102C92 106 128 98 165 74Z" />
    {[0, 56, 112].map(x => (
      <path key={x} className="cut-red cut-gap" d={`M${88 + x} ${140 - x / 8}C${134 + x} 196 ${142 + x} 256 ${112 + x} ${316 + (x === 56 ? 24 : -4)}C${116 + x} 254 ${108 + x} 198 ${88 + x} ${140 - x / 8}Z`} />
    ))}
  </>
);

const Mayor = () => (
  <>
    <path className="cut-line" d={lines(12, i => `M${i * 30} 0V460`)} />
    <path className="cut-paper" d="M165 14C70 14 26 90 26 220V460H304V220C304 90 260 14 165 14Z" />
    <path className="cut-ink cut-gap" d="M24 460C28 386 78 358 128 342H202C252 358 302 386 306 460Z" />
    <path className="cut-paper cut-edge" d="M108 180H222V268C222 322 194 354 165 354C136 354 108 322 108 268Z" />
    <path className="cut-ink cut-gap" d="M94 36H236L226 160H276V190H54V160H104Z" />
    <path className="cut-red" d="M101 118H229L226 154H104Z" />
    <Mirrored>
      <circle className="cut-ink" cx="192" cy="232" r="8" />
      <path className="cut-ink-line" d="M178 214Q194 204 210 214" />
      <path className="cut-ink" d="M165 282C182 264 206 272 236 262C230 304 188 312 165 296Z" />
      <circle className="cut-paper" cx="238" cy="376" r="8" />
      <circle className="cut-paper" cx="222" cy="394" r="8" />
      <circle className="cut-paper" cx="202" cy="408" r="8" />
    </Mirrored>
    <path className="cut-ink-line" d="M165 236V266M152 324H178" />
    <circle className="cut-paper" cx="165" cy="422" r="24" />
    <path className="cut-ink" d="M165 404L171 416L183 422L171 428L165 440L159 428L147 422L159 416Z" />
  </>
);

/** The dead have the word */
const Medium = () => (
  <>
    <path className="cut-line" d={rings(165, 84, 16, 56)} />
    <path className="cut-ink" d="M0 402H330V460H0Z" />
    <path className="cut-paper-line" d="M20 428H150M176 428H310M40 446H250" />
    <path className="cut-ink cut-gap" d="M165 188C96 188 58 230 58 288C58 322 74 346 100 358V404H230V358C256 346 272 322 272 288C272 230 234 188 165 188Z" />
    <Mirrored>
      <path className="cut-paper" d="M184 292C184 266 200 256 218 256C238 256 248 270 246 290C244 314 232 324 214 322C196 320 184 312 184 292Z" />
      <path className="cut-paper" d="M165 312L180 342L165 338Z" />
      <path className="cut-paper-line" d="M178 366V404M202 366V404" />
    </Mirrored>
    <path className="cut-ink cut-gap" d="M138 114H192V206C192 220 178 220 178 206V198C178 190 168 190 168 198V226C168 240 152 240 152 226V200C152 192 138 192 138 182Z" />
    <path className="cut-ink-line" d="M165 114V96" />
    <path className="cut-red cut-gap-thin" d="M165 24C188 56 194 68 194 82A29 29 0 0 1 136 82C136 68 146 58 165 24Z" />
  </>
);

const HEART = 'M0 66C-74 14 -82 -20 -66 -46C-46 -74 -10 -64 0 -36C10 -64 46 -74 66 -46C82 -20 74 14 0 66Z';

/** Two hearts on one arrow */
const Cupid = () => (
  <>
    <path className="cut-line" d={lines(15, i => `M0 ${32 + i * 28}Q165 ${i < 7 ? -28 + i * 30 : 72 + i * 28} 330 ${32 + i * 28}`)} />
    <circle className="cut-paper" cx="165" cy="230" r="150" />
    <g transform="translate(165 230) rotate(-40)">
      <path className="cut-ink cut-gap" d="M-196 -9H150V-28L200 0L150 28V9H-196Z" />
      <path className="cut-ink cut-gap-thin" d="M-200 -9L-184 -33H-140L-156 -9ZM-200 9L-184 33H-140L-156 9Z" />
    </g>
    <path className="cut-ink cut-gap" transform="translate(208 196) scale(.95)" d={HEART} />
    <path className="cut-paper-line" d="M244 158Q258 164 256 182" />
    <path className="cut-red cut-gap" transform="translate(126 262) scale(1)" d={HEART} />
  </>
);

/** The knife in the dark */
const SerialKiller = () => (
  <>
    <path className="cut-line" d={lines(18, i => `M0 ${i * 30}L330 ${i * 30 - 70}`)} />
    <circle className="cut-red cut-gap" cx="165" cy="176" r="128" />
    <path className="cut-paper cut-edge" d="M165 28C202 112 206 214 196 300H134C124 214 128 112 165 28Z" />
    <path className="cut-ink" d="M165 28C202 112 206 214 196 300H165Z" />
    <path className="cut-paper-line" d="M178 150V282" />
    <path className="cut-ink cut-gap" d="M84 298C118 288 212 288 246 298V328C212 318 118 318 84 328Z" />
    <path className="cut-ink cut-gap" d="M140 324H190L196 420C196 440 134 440 134 420Z" />
    <path className="cut-paper-line" d="M144 348H186M142 372H188M140 396H190" />
  </>
);

/** Behind bars, with the key out of reach */
const Jailer = () => (
  <>
    <path className="cut-line" d={lines(17, i => `M0 ${i * 28}H330`)} />
    <path className="cut-ink" d="M52 460V176C52 96 104 44 165 44C226 44 278 96 278 176V460Z" />
    <Mirrored>
      <path className="cut-paper" d="M184 210Q206 190 230 208Q206 228 184 210Z" />
      <circle className="cut-red" cx="206" cy="209" r="8" />
    </Mirrored>
    {[78, 130, 182, 234].map(x => <path key={x} className="cut-paper cut-edge" d={`M${x} 40H${x + 18}V460H${x}Z`} />)}
    <path className="cut-paper cut-edge" d="M36 118H294V140H36ZM36 318H294V340H36Z" />
    <g transform="translate(165 330) rotate(24)">
      <path className="cut-red cut-gap" fillRule="evenodd" d="M0 -52A40 40 0 1 1 -1 -52ZM0 -32A20 20 0 1 0 1 -32Z" />
      <path className="cut-red cut-gap" d="M-9 26H9V112H36V94H22V80H36V62H9V26Z" />
    </g>
  </>
);

const ROLE_CUTS: Record<RoleId, () => ReactNode> = {
  Seer, Werewolf, Doctor, Villager, Witch, Hunter, Sorceress, BlindMinion, KnowingMinion,
  DreamWolf, ShadowWolf, AlphaWolf, WhiteWolf, Jester, Survivor, Bodyguard, Mayor, Medium, Cupid, SerialKiller, Jailer
};

/** The picture of a role. Secret: render it only for its owner, or once the role is public. */
export default function RoleCut({ role }: { role: RoleId }) {
  const Cut = ROLE_CUTS[role];
  return (
    <svg className="woodcut-role" viewBox="0 0 330 460" aria-hidden="true">
      <Cut />
      <rect className="cut-none cut-frame" x="4" y="4" width="322" height="452" />
    </svg>
  );
}
