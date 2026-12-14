import { afterEach, describe, expect, it, vi } from "vitest";

describe("소리 장치 unlock 및 꺼짐 가드", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  function setupMockAudio(state: AudioContextState = "suspended") {
    const resume = vi.fn().mockResolvedValue(undefined);
    const connect = vi.fn();
    let created = 0;
    class MockAudioContext {
      state = state;
      currentTime = 0;
      destination = {};
      constructor() {
        created++;
      }
      createDynamicsCompressor() {
        return {
          threshold: { value: 0 },
          knee: { value: 0 },
          ratio: { value: 0 },
          attack: { value: 0 },
          release: { value: 0 },
          connect,
        };
      }
      createGain() {
        return {
          gain: { value: 0, setTargetAtTime: vi.fn() },
          connect,
          disconnect: vi.fn(),
        };
      }
      resume = resume;
    }
    vi.stubGlobal("window", { AudioContext: MockAudioContext });
    return { getCreated: () => created, resume };
  }

  it("소리가 꺼져 있을 때는 unlock을 불러도 AudioContext를 만들지 않는다", async () => {
    vi.resetModules();
    const mock = setupMockAudio();
    const engine = await import("../engine");

    engine.setEnabled(false);
    engine.unlock();

    expect(mock.getCreated()).toBe(0);
    expect(mock.resume).not.toHaveBeenCalled();
  });

  it("소리가 켜져 있을 때 unlock을 부르면 AudioContext를 1회 만들고 suspended면 resume을 부른다", async () => {
    vi.resetModules();
    const mock = setupMockAudio("suspended");
    const engine = await import("../engine");

    engine.setEnabled(true);
    engine.unlock();

    expect(mock.getCreated()).toBe(1);
    expect(mock.resume).toHaveBeenCalledTimes(1);

    engine.unlock();
    expect(mock.getCreated()).toBe(1);
    expect(mock.resume).toHaveBeenCalledTimes(2);
  });
});
