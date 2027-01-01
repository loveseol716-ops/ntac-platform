import Foundation

func check(_ condition: @autoclosure () -> Bool, _ description: String) {
    guard condition() else { fatalError(description) }
}
let a = RunSummary(id: UUID(), startedAt: Date(), durationSeconds: 1500, distanceMeters: 5000, meanHeartRate: 150, sourceName: "Synthetic")
let b = RunSummary(id: UUID(), startedAt: Date(), durationSeconds: 4200, distanceMeters: 10000, meanHeartRate: nil, sourceName: "Synthetic")
let c = RunSummary(id: UUID(), startedAt: Date(), durationSeconds: 600, distanceMeters: nil, meanHeartRate: nil, sourceName: "Synthetic")
check(a.paceSecondsPerKm == 300, "5 km pace")
check(RunSummary.clock(a.paceSecondsPerKm) == "5:00", "pace formatting")
check(RunSummary.clock(359.6) == "6:00", "rounded rollover")
check(c.paceSecondsPerKm == nil && c.distanceLabel == "—" && c.heartRateLabel == "—", "missing values")
check(RunSummary.positive(Double.nan) == nil && RunSummary.positive(-1) == nil && RunSummary.positive(0) == nil, "invalid quantities")
let total = RunTotals([a, b, c, a])
check(total.count == 3 && total.validDistanceCount == 2, "deduplicate")
check(total.knownDistanceMeters == 15000 && total.weightedPace == 380, "weighted pace; excludes incomplete records")
check(RunTotals([]).weightedPace == nil, "empty period")
check(RunEnvironment(indoor: true) == .indoor, "indoor metadata")
check(RunEnvironment(indoor: false) == .outdoor, "outdoor metadata")
check(RunEnvironment(indoor: nil) == .unknown, "unknown metadata stays unknown")
print("PASS: local running summaries, weighted pace, missing data and UUID deduplication")
