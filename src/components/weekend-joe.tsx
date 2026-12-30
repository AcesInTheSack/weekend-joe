import { useState } from "react";
import { ChevronLeft, Lock, Play, RotateCcw, Star, Volume2, VolumeX } from "lucide-react";
import { art } from "@/game/assets";
import { BACKYARD_CHAPTERS, CHAPTER_SIZE, LEVELS } from "@/game/levels";
import { useWeekendJoe, type Piece, type Shot } from "@/game/use-game";
import type { Critter } from "@/game/yard";

export function WeekendJoe() {
  const game = useWeekendJoe();
  const [help, setHelp] = useState(false);
  const total = LEVELS.length;
  const done = game.save.stars.filter((star) => star > 0).length;
  const lowMoves = game.moves <= 5;
  const lastBuilt = game.save.stars.reduce((found, star, index) => (star > 0 ? index : found), -1);
  const yardDone = done >= total;
  const growthLine = yardDone
    ? "The backyard is done."
    : lastBuilt < 0
      ? "Nothing's in the grass yet. The fire pit goes first."
      : `${LEVELS[lastBuilt].reward} That's ${done} in the yard.`;

  return (
    <main className="stage">
      <div className="phone">
        {game.screen === "title" ? (
          <section className="screen title-screen">
            <div className="hero-stack">
              <img className="hero-joe" src={art("art/joe.png")} alt="Weekend Joe" />
              <h1 className="wordmark">
                Weekend Joe
                <span>Building the Weekend</span>
              </h1>
              <p className="tagline">Match the gear. Build the Saturday.</p>
              <p className="fine">
                {done} of {total} backyard projects · best {game.save.best.toLocaleString()} pts
              </p>
            </div>
            <div className="panel">
              <h2>How a weekend works</h2>
              <ol className="steps">
                <li>
                  <span className="step-num">1</span>
                  Swap neighbors. Only a real match sticks.
                </li>
                <li>
                  <span className="step-num">2</span>
                  Line up 4 for a stripe, 5 for a backyard bomb.
                </li>
                <li>
                  <span className="step-num">3</span>
                  Matches shoot up their column. Break the bushes. Hit the pink nose.
                </li>
              </ol>
              <div className="actions">
                <button className="btn" type="button" onClick={game.playFrontier}>
                  <Play className="icon" aria-hidden="true" />
                  Start the weekend
                </button>
                <button className="btn btn-sun" type="button" onClick={game.openYard}>
                  Backyard projects
                </button>
                <button className="btn btn-ink" type="button" onClick={game.toggleMute}>
                  {game.save.muted ? <VolumeX className="icon" /> : <Volume2 className="icon" />}
                  {game.save.muted ? "Sound off" : "Sound on"}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {game.screen === "yard" ? (
          <section className="screen sheet">
            <div className="topbar">
              <button className="icon-btn" type="button" onClick={game.openTitle} aria-label="Back to title">
                <ChevronLeft />
              </button>
              <div>
                <h1>Joe's backyard</h1>
                <p className="progress-copy">
                  {done} of {total} built · {game.save.lifetime.toLocaleString()} lifetime pts
                </p>
              </div>
              <button
                className="icon-btn"
                type="button"
                onClick={game.toggleMute}
                aria-label={game.save.muted ? "Unmute" : "Mute"}
                aria-pressed={game.save.muted}
              >
                {game.save.muted ? <VolumeX /> : <Volume2 />}
              </button>
            </div>
            <div className="level-list">
              <section className="growth" aria-label="Yard growth">
                <div className="growth-head">
                  <h2>Yard growth</h2>
                  <p>{done} of {total} in the grass</p>
                </div>
                <div className="growth-grid">
                  {LEVELS.map((level, index) => {
                    const built = (game.save.stars[index] ?? 0) > 0;
                    return (
                      <div key={level.id} className={built ? "growth-slot is-built" : "growth-slot"}>
                        {built ? <img src={level.prop} alt={level.name} /> : <span>{level.id}</span>}
                      </div>
                    );
                  })}
                </div>
                <div className="joe-line">
                  <img className="joe-chip" src={art("art/joe.png")} alt="" />
                  <p>{growthLine}</p>
                </div>
              </section>
              {BACKYARD_CHAPTERS.map((chapter, chapterIndex) => {
                const start = chapterIndex * CHAPTER_SIZE;
                const slice = LEVELS.slice(start, start + CHAPTER_SIZE);
                return (
                  <section className="chapter" key={chapter}>
                    <h2>{chapter}</h2>
                    {slice.map((level, offset) => {
                      const index = start + offset;
                      const locked = index + 1 > game.save.unlocked;
                      const stars = game.save.stars[index] ?? 0;
                      const current = index + 1 === game.save.unlocked;
                      return (
                        <button
                          key={level.id}
                          type="button"
                          className={current ? "level-card is-current" : "level-card"}
                          disabled={locked}
                          onClick={() => void game.startLevel(index)}
                        >
                          <span className="level-index">
                            {locked ? <Lock /> : <img src={level.prop} alt="" />}
                          </span>
                          <span>
                            <strong>{level.name}</strong>
                            <small>
                              {level.goal.toLocaleString()} pts · {level.moves} moves
                              {level.weeds > 0 ? ` · ${level.weeds} weeds` : ""}
                            </small>
                            <em>{locked ? "Finish the last project first." : level.reward}</em>
                          </span>
                          <Stars count={stars} />
                        </button>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          </section>
        ) : null}

        {game.screen === "play" ? (
          <section className="screen">
            <div className="topbar">
              <button className="icon-btn" type="button" onClick={game.openYard} aria-label="Back to backyard">
                <ChevronLeft />
              </button>
              <div>
                <h1>{game.level.name}</h1>
                <p>Backyard · {game.level.id} of {total}</p>
              </div>
              <button
                className="icon-btn"
                type="button"
                onClick={game.toggleMute}
                aria-label={game.save.muted ? "Unmute" : "Mute"}
                aria-pressed={game.save.muted}
              >
                {game.save.muted ? <VolumeX /> : <Volume2 />}
              </button>
            </div>
            <div className="stat-row">
              <div className={lowMoves ? "stat is-low" : "stat"}>
                <span>Moves</span>
                <b>{game.moves}</b>
              </div>
              <div className="stat">
                <span>In the yard</span>
                <b>{game.yardLeft}</b>
              </div>
            </div>
            <div className="joe-line">
              <img className="joe-chip" src={art("art/joe.png")} alt="" />
              <p aria-live="polite">{game.message}</p>
            </div>
            <YardFight critters={game.yard} shots={game.shots} onHelp={() => setHelp(true)} />
            <div className="board-wrap">
              <div className={game.shaking ? "board-shell is-shaking" : "board-shell"}>
                <div className="board">
                  <div
                    className="board-grid"
                    role="application"
                    aria-label="Match three board. Drag a tile into a neighbor to swap."
                    onPointerDown={game.onPointerDown}
                    onPointerMove={game.onPointerMove}
                    onPointerUp={game.onPointerUp}
                    onPointerCancel={game.onPointerUp}
                  >
                    {game.pieces.map((piece) => (
                      <Tile
                        key={piece.id}
                        piece={piece}
                        selected={game.selected?.r === piece.r && game.selected?.c === piece.c}
                      />
                    ))}
                    {game.floaters.map((floater) => (
                      <span
                        key={floater.id}
                        className="floater"
                        style={{
                          ["--x" as string]: `${((floater.x + 0.5) / 8) * 100}%`,
                          ["--y" as string]: `${((floater.y + 0.5) / 8) * 100}%`,
                        }}
                        onAnimationEnd={() => game.dismissFloater(floater.id)}
                      >
                        {floater.text}
                      </span>
                    ))}
                    {game.sparks.map((spark) => (
                      <span
                        key={spark.id}
                        className="spark"
                        style={{
                          ["--x" as string]: `${((spark.x + 0.5) / 8) * 100}%`,
                          ["--y" as string]: `${((spark.y + 0.5) / 8) * 100}%`,
                          ["--dx" as string]: `${spark.dx}px`,
                          ["--dy" as string]: `${spark.dy}px`,
                        }}
                        onAnimationEnd={() => game.dismissSpark(spark.id)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {game.joeSmash ? (
              <div className="joe-smash" key={game.joeSmash}>
                <img src={art("art/joe-thumbs.png")} alt="" />
                <b>Weekend Joe</b>
              </div>
            ) : null}
            {game.screen === "play" && !game.result && (help || !game.save.yardBriefed) ? (
              <YardBrief
                onClose={() => {
                  setHelp(false);
                  game.dismissBrief();
                }}
              />
            ) : null}
            {game.result ? (
              <div className="modal-back">
                <div className="modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
                  <img className="modal-joe" src={art("art/joe.png")} alt="" />
                  {game.result.kind === "win" ? (
                    <img className="reward-prop" src={game.level.prop} alt="" />
                  ) : null}
                  <h2 id="result-title">{game.result.kind === "win" ? "Project done" : "Out of Saturday"}</h2>
                  <p className="reward">{game.result.reward}</p>
                  {game.result.kind === "win" ? <Stars count={game.result.stars} /> : null}
                  <p className="score-pop">{game.result.score.toLocaleString()}</p>
                  <p>
                    {game.result.kind === "win"
                      ? `Includes ${game.result.bonus.toLocaleString()} leftover-move bonus`
                      : `${game.yardLeft} still in the yard`}
                  </p>
                  <div className="modal-actions">
                    {game.result.kind === "win" && game.levelIndex < LEVELS.length - 1 ? (
                      <button className="btn" type="button" onClick={() => void game.startLevel(game.levelIndex + 1)}>
                        <Play className="icon" aria-hidden="true" />
                        Next project
                      </button>
                    ) : null}
                    <button className="btn btn-sun" type="button" onClick={() => void game.startLevel(game.levelIndex)}>
                      <RotateCcw className="icon" aria-hidden="true" />
                      {game.result.kind === "win" ? "Play it again" : "Retry"}
                    </button>
                    <button className="btn btn-ink" type="button" onClick={game.openYard}>
                      Projects
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}

function YardFight({
  critters,
  shots,
  onHelp,
}: {
  critters: Critter[];
  shots: Shot[];
  onHelp: () => void;
}) {
  return (
    <div
      className={shots.some((shot) => shot.boom) ? "yard-fight is-hot" : "yard-fight"}
      aria-label="The yard. Match a column to shoot straight up. Clear the weed, the wasp, and the gopher's pink nose."
    >
      <div className="yard-goal">
        <b>Clear the yard</b>
        <span>Match the column under them</span>
      </div>
      <button className="yard-help" type="button" onClick={onHelp} aria-label="What am I looking at">
        ?
      </button>
      <div className="yard-holes" aria-hidden="true">
        <span />
        <span />
      </div>
      {critters.map((critter) =>
        critter.kind === "gopher" ? (
          critter.cols.map((col) => (
            <div
              key={`${critter.id}-${col}`}
              className={col === critter.head ? "seg seg-head" : "seg"}
              style={{ ["--col" as string]: String(col) }}
            >
              {col === critter.head ? (
                <>
                  <img className="critter-art" src={art("art/yard-gopher.png")} alt="" />
                  <b className="hp">Nose {critter.hp}</b>
                </>
              ) : (
                <>
                  <img className="critter-art critter-art-bush" src={art("art/yard-weed.png")} alt="" />
                  <b className="hp">Bush {critter.cover[critter.cols.indexOf(col)] ?? 0}</b>
                </>
              )}
            </div>
          ))
        ) : (
          <div
            key={critter.id}
            className={`critter critter-${critter.kind}`}
            style={{ ["--col" as string]: String(critter.head) }}
          >
            <img
              className="critter-art"
              src={critter.kind === "wasp" ? art("art/yard-wasp.png") : art("art/yard-weed.png")}
              alt=""
            />
            <b className="hp">{critter.kind === "wasp" ? "Wasp" : "Weed"} {critter.hp}</b>
          </div>
        ),
      )}
      {shots.map((shot) => (
        <Volley key={shot.id} shot={shot} />
      ))}
    </div>
  );
}

function YardBrief({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back">
      <div className="modal brief" role="dialog" aria-modal="true" aria-labelledby="brief-title">
        <h2 id="brief-title">This strip is the job</h2>
        <p>Match tiles in a column. The shot goes straight up that same column.</p>
        <ul className="brief-list">
          <li>
            <img src={art("art/yard-weed.png")} alt="" />
            <span>Green plant. That's a weed. Knock the number to 0.</span>
          </li>
          <li>
            <img src={art("art/yard-wasp.png")} alt="" />
            <span>Yellow bug. That's a wasp. Same thing.</span>
          </li>
          <li>
            <img src={art("art/yard-gopher.png")} alt="" />
            <span>He hides behind bushes. Shoot a bush and it breaks. Only the pink nose knocks him out. He keeps moving, so the nose won't stay stuck.</span>
          </li>
        </ul>
        <p>Clear all of them before Moves hits 0. That's the win.</p>
        <button className="btn" type="button" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}

function Volley({ shot }: { shot: Shot }) {
  const count = shot.boom ? 14 : Math.min(12, 7 + shot.power);
  const bits = Array.from({ length: count }, (_, index) => {
    const seed = (shot.id * 17 + index * 13) % 97;
    return {
      index,
      delay: `${(index % 6) * 28}ms`,
      x: `${((seed % 19) - 9) * 2.2}px`,
      y: `${78 + (seed % 28)}px`,
      size: index % 4 === 0 ? "0.7rem" : "0.95rem",
      spark: index % 3 === 2,
      coin: index % 2 === 0 ? "#ffe07a" : shot.color,
    };
  });
  const chunks = shot.boom
    ? Array.from({ length: 8 }, (_, index) => {
        const seed = (shot.id * 11 + index * 19) % 80;
        const side = index % 2 === 0 ? -1 : 1;
        return {
          index,
          x: `${side * (10 + (seed % 22))}px`,
          y: `${(index % 2 === 0 ? -1 : 1) * (8 + (seed % 16))}px`,
          r: `${side * (40 + seed)}deg`,
        };
      })
    : [];
  return (
    <div
      className={shot.boom ? "shot is-boom" : "shot"}
      style={{ ["--col" as string]: String(shot.col), ["--shot" as string]: shot.color }}
    >
      <i className="beam" />
      <i className="beam-core" />
      {bits.map((bit) => (
        <i
          key={bit.index}
          className={bit.spark ? "bit is-spark" : "bit"}
          style={{
            ["--d" as string]: bit.delay,
            ["--x" as string]: bit.x,
            ["--y" as string]: bit.y,
            ["--s" as string]: bit.size,
            ["--coin" as string]: bit.coin,
          }}
        />
      ))}
      {shot.boom ? <i className="ring" /> : null}
      {shot.boom ? <i className="blast" /> : null}
      {chunks.map((chunk) => (
        <i
          key={chunk.index}
          className="chunk"
          style={{ ["--x" as string]: chunk.x, ["--y" as string]: chunk.y, ["--r" as string]: chunk.r }}
        />
      ))}
      {shot.text ? <span>{shot.text}</span> : null}
    </div>
  );
}

function Tile({ piece, selected }: { piece: Piece; selected: boolean }) {
  return (
    <div
      className="tile"
      data-selected={selected ? "true" : "false"}
      data-hint={piece.hint ? "true" : "false"}
      data-land={piece.land ? "true" : "false"}
      data-blocker={piece.blocker ? "true" : "false"}
      data-special={piece.special ?? "none"}
      style={{ transform: `translate(${piece.x * 100}%, ${piece.y * 100}%) scale(${piece.scale})` }}
      aria-hidden="true"
    >
      <div className="tile-face">
        <img src={art(`art/tile-${piece.kind}.png`)} alt="" />
        {piece.hintStep ? <b className="hint-step">{piece.hintStep}</b> : null}
        {piece.special ? <span className="special-glint" /> : null}
      </div>
    </div>
  );
}

function Stars({ count }: { count: number }) {
  return (
    <span className="stars" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((index) => (
        <Star key={index} className={index < count ? "is-on" : undefined} aria-hidden="true" />
      ))}
    </span>
  );
}
