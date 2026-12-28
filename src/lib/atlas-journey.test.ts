import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { journeyById } from "../data/journeys.ts";
import { placeForRecord } from "../data/places.ts";
import {
  buildGuidedTourData,
  formatTourNodeBadge,
  nextStepIndexForPlaceNode,
} from "./atlas-journey.ts";

describe("atlas-journey", () => {
  it("groups repeated Jerusalem and Rome stops for Paul's mission journey", () => {
    const journey = journeyById("paul-mission-letters");
    assert.ok(journey);
    const tour = buildGuidedTourData(journey, 2, placeForRecord);
    assert.equal(tour.unlocatedStepIndices.length, 0);
    assert.equal(tour.currentStop?.stopNumber, 3);
    assert.equal(tour.currentStop?.place.id, "jerusalem");

    const jerusalem = tour.placeNodes.find((n) => n.place.id === "jerusalem");
    assert.ok(jerusalem);
    assert.equal(formatTourNodeBadge(jerusalem.stops), "1·3");
    assert.equal(jerusalem.hasCurrent, true);
    assert.equal(nextStepIndexForPlaceNode(jerusalem, 2), 0);
    assert.equal(nextStepIndexForPlaceNode(jerusalem, 1), 2);

    const rome = tour.placeNodes.find((n) => n.place.id === "rome");
    assert.ok(rome);
    assert.equal(formatTourNodeBadge(rome.stops), "5·6");
    assert.equal(nextStepIndexForPlaceNode(rome, 0), 4);
    assert.equal(nextStepIndexForPlaceNode(rome, 4), 5);
    assert.equal(nextStepIndexForPlaceNode(rome, 5), 4);

    assert.equal(tour.legs[0]?.status, "completed");
    assert.equal(tour.legs[1]?.status, "active");
    assert.equal(tour.legs[2]?.status, "upcoming");
  });

  it("collapses contiguous runs of 3+ stops into a range badge", () => {
    const journey = journeyById("life-of-jesus");
    assert.ok(journey);
    const tour = buildGuidedTourData(journey, 4, placeForRecord);
    const jerusalem = tour.placeNodes.find((n) => n.place.id === "jerusalem");
    assert.ok(jerusalem);
    assert.equal(formatTourNodeBadge(jerusalem.stops), "4–6");
    assert.equal(jerusalem.hasCurrent, true);
    assert.equal(jerusalem.allCompleted, false);
  });

  it("tracks unlocated steps honestly while connecting located stops", () => {
    const journey = journeyById("creation-to-babel");
    assert.ok(journey);
    const tour = buildGuidedTourData(journey, 5, placeForRecord);
    assert.deepEqual(tour.unlocatedStepIndices, [0, 1, 2, 3]);
    assert.equal(tour.stops.length, 2);
    assert.equal(tour.stops[0]?.stopNumber, 5);
    assert.equal(tour.stops[1]?.stopNumber, 6);
    assert.equal(tour.legs.length, 1);
    assert.equal(tour.legs[0]?.status, "active");
  });
});
