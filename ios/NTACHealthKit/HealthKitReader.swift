import Foundation
import HealthKit

/// No writes, uploads, persistent storage, or background delivery.
final class HealthKitReader {
    private let store = HKHealthStore()
    private let workoutType = HKObjectType.workoutType()
    private let distanceType = HKObjectType.quantityType(forIdentifier: .distanceWalkingRunning)!
    private let heartType = HKObjectType.quantityType(forIdentifier: .heartRate)!

    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    func requestReadAccess() async throws {
        let types: Set<HKObjectType> = [workoutType, distanceType, heartType]
        // Completion does not reveal whether individual read permissions were granted.
        try await store.requestAuthorization(toShare: [], read: types)
    }

    func runs(days: Int, now: Date = Date()) async throws -> [RunSummary] {
        let start = Calendar.current.date(byAdding: .day, value: -days, to: now) ?? now
        let predicate = NSCompoundPredicate(andPredicateWithSubpredicates: [
            HKQuery.predicateForWorkouts(with: .running),
            HKQuery.predicateForSamples(withStart: start, end: now, options: [.strictStartDate, .strictEndDate])
        ])
        let samples: [HKWorkout] = try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(sampleType: workoutType, predicate: predicate,
                                      limit: HKObjectQueryNoLimit,
                                      sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]) { _, samples, error in
                if let error { continuation.resume(throwing: error); return }
                continuation.resume(returning: samples?.compactMap { $0 as? HKWorkout } ?? [])
            }
            store.execute(query)
        }
        let bpmUnit = HKUnit.count().unitDivided(by: HKUnit.minute())
        return samples.map { workout in
            // Workout-associated statistics only, not unrelated heart-rate samples in the time range.
            let distance = workout.statistics(for: distanceType)?.sumQuantity()?.doubleValue(for: .meter())
                ?? workout.totalDistance?.doubleValue(for: .meter())
            let heartRate = workout.statistics(for: heartType)?.averageQuantity()?.doubleValue(for: bpmUnit)
            return RunSummary(id: workout.uuid, startedAt: workout.startDate,
                              durationSeconds: workout.duration,
                              distanceMeters: RunSummary.positive(distance),
                              meanHeartRate: RunSummary.positive(heartRate),
                              sourceName: workout.sourceRevision.source.name,
                              environment: RunEnvironment(indoor: workout.metadata?[HKMetadataKeyIndoorWorkout] as? Bool))
        }
    }
}
