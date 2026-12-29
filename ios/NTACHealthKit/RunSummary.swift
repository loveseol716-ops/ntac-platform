import Foundation

enum RunEnvironment: String, Equatable {
    case outdoor, indoor, unknown

    init(indoor: Bool?) {
        switch indoor { case .some(true): self = .indoor; case .some(false): self = .outdoor; case .none: self = .unknown }
    }

    var label: String {
        switch self { case .indoor: return "실내 러닝"; case .outdoor: return "야외 러닝"; case .unknown: return "러닝 환경 미기록" }
    }
}

/// Device-local view model. Missing measurements remain nil, never fabricated.
struct RunSummary: Identifiable, Equatable {
    let id: UUID
    let startedAt: Date
    let durationSeconds: Double
    let distanceMeters: Double?
    let meanHeartRate: Double?
    let sourceName: String
    var environment: RunEnvironment = .unknown

    static func positive(_ value: Double?) -> Double? {
        guard let value, value.isFinite, value > 0 else { return nil }
        return value
    }

    var paceSecondsPerKm: Double? {
        guard let distance = Self.positive(distanceMeters),
              let duration = Self.positive(durationSeconds) else { return nil }
        return Self.positive(duration / (distance / 1000))
    }

    static func clock(_ seconds: Double?) -> String {
        guard let seconds = positive(seconds), seconds < 86_400 else { return "—" }
        let rounded = Int(seconds.rounded())
        return String(format: "%d:%02d", rounded / 60, rounded % 60)
    }

    var distanceLabel: String {
        guard let distance = Self.positive(distanceMeters) else { return "—" }
        return String(format: "%.2f km", distance / 1000)
    }
    var heartRateLabel: String {
        guard let bpm = Self.positive(meanHeartRate), bpm < 1000 else { return "—" }
        return "\(Int(bpm.rounded())) bpm"
    }
}

struct RunTotals {
    let count: Int
    let knownDistanceMeters: Double
    let validDistanceCount: Int
    let weightedPace: Double?

    init(_ runs: [RunSummary]) {
        let unique = Dictionary(runs.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first }).values
        count = unique.count
        let knownDistance = unique.compactMap { RunSummary.positive($0.distanceMeters) }
        validDistanceCount = knownDistance.count
        knownDistanceMeters = knownDistance.reduce(0, +)
        let paired = unique.compactMap { run -> (Double, Double)? in
            guard let distance = RunSummary.positive(run.distanceMeters),
                  let duration = RunSummary.positive(run.durationSeconds) else { return nil }
            return (distance, duration)
        }
        let distance = paired.reduce(0.0) { $0 + $1.0 }
        let duration = paired.reduce(0.0) { $0 + $1.1 }
        weightedPace = distance > 0 ? RunSummary.positive(duration / (distance / 1000)) : nil
    }
}
