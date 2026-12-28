import type { GuidedJourney, JourneyStep } from "../data/journeys.ts";
import type { AtlasPlace } from "../data/places.ts";

export interface GuidedTourStop {
  stepIndex: number;
  stopNumber: number;
  step: JourneyStep;
  place: AtlasPlace;
  isCurrent: boolean;
  isCompleted: boolean;
}

export interface GuidedTourLeg {
  key: string;
  from: GuidedTourStop;
  to: GuidedTourStop;
  status: "completed" | "active" | "upcoming";
}

export interface GuidedTourPlaceNode {
  place: AtlasPlace;
  stops: GuidedTourStop[];
  hasCurrent: boolean;
  allCompleted: boolean;
}

export interface GuidedTourData {
  journey: GuidedJourney;
  activeStepIndex: number;
  stops: GuidedTourStop[];
  legs: GuidedTourLeg[];
  placeNodes: GuidedTourPlaceNode[];
  currentStop: GuidedTourStop | null;
  unlocatedStepIndices: number[];
}

export function buildGuidedTourData(
  journey: GuidedJourney,
  activeStepIndex: number,
  resolvePlace: (recordId: string) => AtlasPlace | undefined,
): GuidedTourData {
  const safeIndex =
    journey.steps.length === 0
      ? 0
      : Math.min(Math.max(Math.round(activeStepIndex), 0), journey.steps.length - 1);

  const stops: GuidedTourStop[] = [];
  const unlocatedStepIndices: number[] = [];
  let currentStop: GuidedTourStop | null = null;

  for (let i = 0; i < journey.steps.length; i += 1) {
    const step = journey.steps[i];
    const place = resolvePlace(step.recordId);
    if (!place) {
      unlocatedStepIndices.push(i);
      continue;
    }
    const stop: GuidedTourStop = {
      stepIndex: i,
      stopNumber: i + 1,
      step,
      place,
      isCurrent: i === safeIndex,
      isCompleted: i < safeIndex,
    };
    stops.push(stop);
    if (stop.isCurrent) currentStop = stop;
  }

  const legs: GuidedTourLeg[] = [];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const from = stops[i];
    const to = stops[i + 1];
    if (from.place.id === to.place.id) continue;
    const status: GuidedTourLeg["status"] =
      to.stepIndex === safeIndex
        ? "active"
        : to.stepIndex < safeIndex
          ? "completed"
          : "upcoming";
    legs.push({
      key: `${from.stepIndex}-${to.stepIndex}-${from.place.id}-${to.place.id}`,
      from,
      to,
      status,
    });
  }

  const nodesByPlace = new Map<string, GuidedTourPlaceNode>();
  for (const stop of stops) {
    const existing = nodesByPlace.get(stop.place.id);
    if (existing) {
      existing.stops.push(stop);
      if (stop.isCurrent) existing.hasCurrent = true;
      if (!stop.isCompleted) existing.allCompleted = false;
    } else {
      nodesByPlace.set(stop.place.id, {
        place: stop.place,
        stops: [stop],
        hasCurrent: stop.isCurrent,
        allCompleted: stop.isCompleted,
      });
    }
  }

  return {
    journey,
    activeStepIndex: safeIndex,
    stops,
    legs,
    placeNodes: [...nodesByPlace.values()],
    currentStop,
    unlocatedStepIndices,
  };
}

export function formatTourNodeBadge(stops: readonly GuidedTourStop[]): string {
  if (stops.length === 0) return "";
  if (stops.length === 1) return String(stops[0].stopNumber);
  const numbers = stops.map((stop) => stop.stopNumber).sort((a, b) => a - b);
  let contiguous = true;
  for (let i = 1; i < numbers.length; i += 1) {
    if (numbers[i] !== numbers[i - 1] + 1) {
      contiguous = false;
      break;
    }
  }
  if (contiguous && numbers.length >= 3) {
    return `${numbers[0]}–${numbers[numbers.length - 1]}`;
  }
  return numbers.join("·");
}

export function nextStepIndexForPlaceNode(
  node: GuidedTourPlaceNode,
  activeStepIndex: number,
): number {
  if (node.stops.length === 0) return activeStepIndex;
  const idx = node.stops.findIndex((stop) => stop.stepIndex === activeStepIndex);
  if (idx >= 0) {
    return node.stops[(idx + 1) % node.stops.length].stepIndex;
  }
  const upcoming = node.stops.find((stop) => stop.stepIndex >= activeStepIndex);
  return upcoming ? upcoming.stepIndex : node.stops[0].stepIndex;
}
