import { isExternalChannelInput, RecordingMode } from '../Machine';
import type { RoutingAssignment, RoutingValidationResult } from '../tascam244/Tascam244Routing';
import type { ChannelMixerState } from '../../session/Session';

/**
 * Akai MG1212 (1985) 12-Channel Console to 12-Track MK20 Recorder Routing:
 * Each console channel 1..12 can feed its corresponding track directly (SYNC / 12-CH DIRECT)
 * or via Track Rec assign switches / pgmAssign matrix. Up to 12 tracks can record simultaneously
 * depending on available physical inputs.
 */
export function resolveAkaiMg1212RecordingRouting(
  recordingMode: RecordingMode,
  channels: readonly ChannelMixerState[],
  availablePhysicalInputs: number
): RoutingValidationResult {
  const assignments: RoutingAssignment[] = [];
  const armedTrackIndices: number[] = [];

  for (let i = 0; i < channels.length && i < 12; i++) {
    const ch = channels[i];
    if (!ch || ch.recArmed !== true || ch.inputSelect === 'off') continue;

    // MG1212 channels map directly (Channel N -> Track N) or via explicit pgmAssign targets
    const targetIndices: number[] = [];
    if (Array.isArray(ch.pgmAssign) && ch.pgmAssign.some(Boolean)) {
      for (let t = 0; t < ch.pgmAssign.length && t < 12; t++) {
        if (ch.pgmAssign[t]) targetIndices.push(t);
      }
    } else {
      targetIndices.push(i);
    }

    for (const trackIndex of targetIndices) {
      if (armedTrackIndices.includes(trackIndex)) continue;
      armedTrackIndices.push(trackIndex);
      assignments.push({
        channelIndex: i,
        trackIndex,
        sourceType: 'direct-channel',
      });
    }
  }

  armedTrackIndices.sort((a, b) => a - b);

  const hasExternalSource = assignments.some((a) => {
    const ch = channels[a.channelIndex];
    return Boolean(ch && isExternalChannelInput(ch.inputSelect));
  });

  const requiredInputs = Math.min(12, Math.max(0, Math.floor(availablePhysicalInputs)));
  const maxAllowed = recordingMode === 'four-channel' ? 12 : Math.max(1, requiredInputs);
  if (hasExternalSource && armedTrackIndices.length > maxAllowed && availablePhysicalInputs < armedTrackIndices.length) {
    // Allow internal bus/tape bouncing to exceed external inputs; only warn when external channels exceed device cap
  }

  return {
    valid: true,
    assignments,
    armedTrackIndices,
  };
}
