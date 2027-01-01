import SwiftUI
import HealthKit

@main
struct NTACHealthApp: App {
    var body: some Scene {
        WindowGroup { RunDashboard() }
    }
}

@MainActor
final class RunDashboardModel: ObservableObject {
    @Published private(set) var runs: [RunSummary] = []
    @Published private(set) var loading = false
    @Published private(set) var attempted = false
    @Published private(set) var message: String?
    @Published private(set) var connectedForSession = false
    private let reader = HealthKitReader()
    private var generation = UUID()
    var available: Bool { reader.isAvailable }

    func connect(days: Int) async {
        guard available, !loading else { return }
        let token = UUID()
        generation = token
        loading = true
        message = nil
        do {
            try await reader.requestReadAccess()
            guard generation == token else { return }
            connectedForSession = true
            await read(days: days, token: token)
        } catch {
            guard generation == token else { return }
            runs = []
            attempted = true
            message = "건강 앱 접근 요청을 완료하지 못했어요. 기기 설정을 확인해 주세요."
        }
        if generation == token { loading = false }
    }

    func refresh(days: Int) async {
        guard connectedForSession, available, !loading else { return }
        let token = UUID()
        generation = token
        loading = true
        message = nil
        runs = []
        await read(days: days, token: token)
        if generation == token { loading = false }
    }

    private func read(days: Int, token: UUID) async {
        do {
            let records = try await reader.runs(days: days)
            guard generation == token else { return }
            runs = records
            attempted = true
        } catch {
            guard generation == token else { return }
            runs = []
            attempted = true
            message = "러닝 기록을 읽지 못했어요. 잠금 해제 후 다시 시도해 주세요."
        }
    }

    func clear() {
        generation = UUID()
        runs = []
        loading = false
        attempted = false
        connectedForSession = false
        message = nil
    }
}

struct RunDashboard: View {
    @StateObject private var model = RunDashboardModel()
    @Environment(\.scenePhase) private var scenePhase
    @State private var days = 30
    private let green = Color(red: 0.04, green: 0.22, blue: 0.16)

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Text("NOLTO ATHLETE CLUB").font(.caption.weight(.semibold)).tracking(2).foregroundStyle(green)
                    Text("나의 러닝 기록").font(.largeTitle.bold())
                    Text("Apple 건강 앱의 러닝 기록을 확인하세요.").foregroundStyle(.secondary)
                    overview
                    Picker("기간", selection: $days) {
                        Text("7일").tag(7)
                        Text("30일").tag(30)
                    }
                    .pickerStyle(.segmented)
                    .disabled(model.loading)
                    .onChange(of: days) { value in Task { await model.refresh(days: value) } }
                    action
                    if model.loading { ProgressView("기록 읽는 중").frame(maxWidth: .infinity) }
                    if let message = model.message {
                        Text(message).font(.subheadline).foregroundStyle(.secondary)
                    } else if model.attempted && model.runs.isEmpty && !model.loading {
                        Text("표시할 러닝 기록이 없어요. 건강 앱에 기록이 있거나 읽기 권한이 허용되었는지 확인해 주세요.")
                            .foregroundStyle(.secondary).font(.subheadline)
                    }
                    if !model.runs.isEmpty {
                        Text("최근 러닝").font(.title2.bold())
                        ForEach(model.runs) { run in workoutCard(run) }
                    }
                    Text("개발 테스트 버전 · 이 화면의 운동 기록은 기기에만 표시됩니다. NTAC 서버 전송과 실시간 심박 공유는 제공하지 않습니다.")
                        .font(.footnote).foregroundStyle(.secondary)
                    if model.connectedForSession {
                        Button("이 화면의 기록 지우기", role: .destructive) { model.clear() }.font(.footnote)
                        Text("건강 앱의 원본은 삭제되지 않습니다. 접근 권한은 iPhone 건강 설정에서 변경할 수 있어요.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                }
                .padding(22)
            }
            .background(Color(uiColor: .systemGroupedBackground))
            .navigationTitle("NTAC")
            .navigationBarTitleDisplayMode(.inline)
            .onChange(of: scenePhase) { phase in
                // Never retain imported records when the app moves to the background.
                if phase == .background { model.clear() }
            }
            .privacySensitive()
        }
        .tint(green)
    }

    private var action: some View {
        Button {
            Task {
                if model.connectedForSession { await model.refresh(days: days) }
                else { await model.connect(days: days) }
            }
        } label: {
            Label(model.connectedForSession ? "기록 새로고침" : "Apple 건강 연결", systemImage: "heart.text.square")
                .font(.headline).frame(maxWidth: .infinity).padding(12)
        }
        .buttonStyle(.borderedProminent)
        .disabled(!model.available || model.loading)
    }

    private var overview: some View {
        let totals = RunTotals(model.runs)
        return VStack(alignment: .leading, spacing: 14) {
            Text("최근 \(days)일").font(.subheadline)
            Text(totals.validDistanceCount > 0 ? String(format: "%.2f km", totals.knownDistanceMeters / 1000) : "— km")
                .font(.system(size: 39, weight: .bold, design: .rounded))
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text("러닝 횟수").font(.caption).opacity(0.8)
                    Text(model.attempted ? "\(totals.count)회" : "—").font(.title3.bold())
                }
                Spacer()
                VStack(alignment: .leading, spacing: 3) {
                    Text("거리 가중 평균 페이스").font(.caption).opacity(0.8)
                    Text("\(RunSummary.clock(totals.weightedPace)) /km").font(.title3.bold())
                }
            }
            if totals.validDistanceCount < totals.count {
                Text("거리 미기록 운동은 거리·평균 페이스 집계에서 제외").font(.caption)
            }
        }
        .padding(22)
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(green, in: RoundedRectangle(cornerRadius: 20))
    }

    private func workoutCard(_ run: RunSummary) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(run.startedAt.formatted(date: .abbreviated, time: .shortened)).font(.subheadline.weight(.semibold))
                Spacer()
                Image(systemName: "figure.run").foregroundStyle(green)
            }
            Text("\(run.environment.label) · \(run.sourceName)").font(.caption).foregroundStyle(.secondary)
            HStack {
                metric("거리", run.distanceLabel)
                metric("운동 시간", RunSummary.clock(run.durationSeconds))
                metric("평균 페이스", RunSummary.clock(run.paceSecondsPerKm) + " /km")
                metric("평균 심박", run.heartRateLabel)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 14))
    }

    private func metric(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.caption2).foregroundStyle(.secondary)
            Text(value).font(.subheadline.monospacedDigit().weight(.semibold)).lineLimit(1).minimumScaleFactor(0.75)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}
