import Combine
import CoreBluetooth
import SwiftUI

final class HeartReceiver: NSObject, ObservableObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    @Published private(set) var devices: [CBPeripheral] = []
    @Published private(set) var bpm: Int?
    @Published private(set) var status = "블루투스 권한을 확인하고 있어요."
    @Published private(set) var selected: CBPeripheral?
    @Published private(set) var ready = false

    private let serviceID = CBUUID(string: "180D")
    private let measurementID = CBUUID(string: "2A37")
    private var central: CBCentralManager!
    private var expiry: Timer?

    override init() {
        super.init()
        central = CBCentralManager(delegate: self, queue: .main)
    }

    func scan() {
        guard ready, selected == nil else { return }
        devices.removeAll()
        status = "워치에서 심박 전송을 켜고 목록에서 선택하세요."
        central.scanForPeripherals(withServices: [serviceID])
    }

    func connect(_ device: CBPeripheral) {
        guard ready, selected == nil else { return }
        central.stopScan()
        selected = device
        device.delegate = self
        status = "연결 중…"
        central.connect(device)
    }

    func disconnect() {
        guard let selected else { return }
        central.cancelPeripheralConnection(selected)
        clearReading()
        status = "연결 해제 중…"
    }

    private func clearReading() {
        expiry?.invalidate()
        expiry = nil
        bpm = nil
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        ready = central.state == .poweredOn
        if !ready {
            clearReading()
            selected = nil
            devices.removeAll()
        }
        switch central.state {
        case .poweredOn: status = "워치를 검색할 수 있어요."
        case .unauthorized: status = "아이폰 설정에서 NTAC 심박 앱의 블루투스 접근을 허용하세요."
        case .poweredOff: status = "아이폰 블루투스를 켜 주세요."
        case .unsupported: status = "이 기기에서는 블루투스 연결을 지원하지 않아요."
        default: status = "블루투스가 준비되기를 기다리고 있어요."
        }
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi RSSI: NSNumber) {
        guard !devices.contains(where: { $0.identifier == peripheral.identifier }) else { return }
        devices.append(peripheral)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard selected?.identifier == peripheral.identifier else { return }
        peripheral.discoverServices([serviceID])
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        endConnection(peripheral, text: "연결에 실패했어요. 워치에서 심박 전송을 확인하고 다시 검색하세요.")
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        endConnection(peripheral, text: "연결이 해제됐어요. 다시 연결하려면 워치를 검색하세요.")
    }

    private func endConnection(_ peripheral: CBPeripheral, text: String) {
        guard selected?.identifier == peripheral.identifier else { return }
        clearReading()
        selected = nil
        status = text
    }

    private func failSetup(_ peripheral: CBPeripheral) {
        central.cancelPeripheralConnection(peripheral)
        endConnection(peripheral, text: "워치에서 심박 데이터를 받을 수 없어요. 심박 전송 설정을 확인하세요.")
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard selected?.identifier == peripheral.identifier else { return }
        guard error == nil, let service = peripheral.services?.first(where: { $0.uuid == serviceID }) else {
            failSetup(peripheral)
            return
        }
        peripheral.discoverCharacteristics([measurementID], for: service)
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard selected?.identifier == peripheral.identifier else { return }
        guard error == nil, let characteristic = service.characteristics?.first(where: { $0.uuid == measurementID }) else {
            failSetup(peripheral)
            return
        }
        peripheral.setNotifyValue(true, for: characteristic)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic, error: Error?) {
        guard selected?.identifier == peripheral.identifier else { return }
        guard error == nil, characteristic.isNotifying else {
            failSetup(peripheral)
            return
        }
        status = "연결됐어요. 심박 데이터를 기다리고 있어요."
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard selected?.identifier == peripheral.identifier, characteristic.uuid == measurementID,
              error == nil, let data = characteristic.value, let reading = Self.readBPM(data) else { return }
        bpm = reading
        status = "실시간 심박 수신 중"
        expiry?.invalidate()
        expiry = Timer.scheduledTimer(withTimeInterval: 8, repeats: false) { [weak self] _ in
            self?.clearReading()
            self?.status = "심박 신호를 기다리고 있어요."
        }
    }

    static func readBPM(_ data: Data) -> Int? {
        let bytes = Array(data)
        guard bytes.count >= 2 else { return nil }
        let wide = bytes[0] & 1 != 0
        guard !wide || bytes.count >= 3 else { return nil }
        let reading = wide ? Int(bytes[1]) | (Int(bytes[2]) << 8) : Int(bytes[1])
        return reading > 0 ? reading : nil
    }
}

@main
struct NTACHeartPilot: App {
    var body: some Scene {
        WindowGroup { HeartPilotView() }
    }
}

struct HeartPilotView: View {
    @StateObject private var receiver = HeartReceiver()

    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(spacing: 4) {
                        Text(receiver.bpm.map { String($0) } ?? "—")
                            .font(.system(size: 72, weight: .bold, design: .monospaced))
                        Text("BPM").font(.headline)
                    }
                    .frame(maxWidth: .infinity)
                    .padding()
                    .foregroundStyle(.white)
                    .listRowBackground(cardColor)
                    Text(receiver.status)
                }
                Section("심박 전송 워치") {
                    if receiver.selected != nil {
                        Button("연결 해제", role: .destructive) { receiver.disconnect() }
                    } else {
                        Button("워치 검색") { receiver.scan() }
                            .disabled(!receiver.ready)
                        ForEach(receiver.devices, id: \.identifier) { device in
                            Button("\(device.name ?? "심박 센서") · \(device.identifier.uuidString.suffix(4))") {
                                receiver.connect(device)
                            }
                        }
                    }
                }
            }
            .navigationTitle("NTAC 심박 테스트")
        }
    }

    private var cardColor: Color {
        let bpm = receiver.bpm ?? 100
        switch bpm {
        case ..<100: return Color(red: 0.19, green: 0.27, blue: 0.33)
        case 130..<150: return Color(red: 0.24, green: 0.29, blue: 0.11)
        case 150..<170: return Color(red: 0.41, green: 0.25, blue: 0.08)
        case 170...: return Color(red: 0.40, green: 0.12, blue: 0.21)
        default: return Color(red: 0.07, green: 0.20, blue: 0.15)
        }
    }
}
