// 앱이 쓰는 소리의 이름들 (설계서 11-2). 모두 소리가 꺼져 있으면 아무것도 하지 않는다.
import * as E from "./engine";
import * as V from "./events";

export { pcOfHour, CHORD_GAP, FIFTH_GAP } from "./events";
export { ANSWER_AT, cueFor } from "./cues";
export type { Snap } from "./cues";
export const setSoundEnabled = E.setEnabled;
export const unlockSound = E.unlock;
export const cutSound = E.cut;
export const tickSound = E.tick;
export const cuckooSound = E.cuckoo;

/** 한 음 (놀이터에서 숫자판을 누를 때 따위) */
export const ringNote = (pc: number): void => E.play(V.noteEvents(pc));
/** 5도 들려주기: 출발 음에서 5도 위(up)나 아래 */
export const ringFifth = (startPc: number, up: boolean, both = true): void => E.play(V.fifthEvents(startPc, up, both));
/** 화음 하나 */
export const ringChord = (pc: number, suffix: string): void => E.play(V.chordEvents(pc, suffix));
/** 화음 진행 */
export const ringProgression = (list: ReadonlyArray<{ pc: number; suffix: string }>): void => E.play(V.progressionEvents(list));
/** 음계: 장음계나 (자연)단음계. tonicMidi는 으뜸음의 MIDI 번호 */
export const ringScale = (tonicMidi: number, minor: boolean): void => E.play(V.scaleEvents(tonicMidi, minor ? V.MINOR_SCALE : V.MAJOR_SCALE));
/** 맞았을 때의 높은 종 둘 */
export const ringRight = (): void => E.play(V.rightEvents());
/** 틀렸을 때의 낮은 종 하나 */
export const ringWrong = (): void => E.play(V.wrongEvents());
/** 결과: 별 수만큼 */
export const ringStars = (n: number): void => E.play(V.starsEvents(n));
/** 종 사건들을 그대로 울린다 (cues가 만든 문제의 소리) */
export const playEvents = (events: readonly V.BellEvent[]): void => E.play(events);
