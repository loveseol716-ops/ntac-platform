"""NTAC Windows receiver. Only opaque bindings and watch addresses persist, under current-user DPAPI."""
import asyncio, json, os, sys, time, urllib.request
from pathlib import Path
import tkinter as tk
from tkinter import ttk, messagebox

def pulse(data):
    if len(data)<2 or data[0]&6==4: return None
    n=2 if data[0]&1 else 1
    if len(data)<=n: return None
    return int.from_bytes(data[1:n+1],"little") or None

def targets(pairs, roster):
    return {k:pairs[k] for k in roster if k in pairs and list(pairs.values()).count(pairs[k])==1}

def save():
    path.parent.mkdir(exist_ok=True)
    tmp=path.with_suffix(".tmp")
    tmp.write_bytes(win32crypt.CryptProtectData(json.dumps(config).encode(),"NTAC",None,None,None,1))
    tmp.replace(path)

def fetch(key, pin=None, batch=None):
    req=urllib.request.Request(URL+"/rest/v1/rpc/"+("sweat_station" if batch is not None else "ntac_station"),
        json.dumps({"station_key":key,**(batch if batch is not None else {"pin":pin})}).encode(),
        {"Content-Type":"application/json","apikey":KEY})
    with urllib.request.urlopen(req,timeout=6) as r: return json.load(r)

async def monitor(k,device):
    last=time.monotonic()
    def receive(_,data):
        nonlocal last
        if tasks.get(k) is not job: return
        bpm=pulse(data)
        if bpm:
            last=time.monotonic()
            samples[k]=(last,bpm)
        else: samples.pop(k,None)
    job=asyncio.current_task()
    try:
        async with BleakClient(device,timeout=10) as client:
            await client.start_notify("00002a37-0000-1000-8000-00805f9b34fb",receive)
            while client.is_connected and time.monotonic()-last<15:
                await asyncio.sleep(.5)
    except Exception: pass
    finally:
        if tasks.get(k) is job:
            samples.pop(k,None)
            tasks.pop(k,None)

def stop(k):
    tasks.pop(k).cancel()
    samples.pop(k,None)

def reconcile(data):
    global roster,session
    new=data.get("members",{})
    wanted=targets(config["pairs"],new)
    for k in list(tasks):
        if session!=data.get("session") or k not in wanted: stop(k)
    roster,session=new,data.get("session")

async def poll():
    allowed={}
    prior=None
    while True:
        tick=time.monotonic()
        key=config.get("key")
        if key:
            try:
                readings={k:v for k,(ts,v) in samples.items() if k in allowed and 0<=tick-ts<=2 and prior==session and k in roster}
                data=await asyncio.to_thread(fetch,key,None,{"previous_session":session,"readings":readings})
                allowed=data.get("record",{})
                prior=data.get("session")
                if key==config.get("key"):
                    reconcile(data)
                    state.set("수업 중 · 등록 워치 자동 연결" if session else "수업 대기 · TV 심박 표시가 켜진 수업에서 연결됩니다")
            except Exception:
                reconcile({})
                state.set("연결 중지 · 인터넷 또는 수신기 키 확인")
        await asyncio.sleep(max(.2,5-(time.monotonic()-tick)))

HR_SERVICE="0000180d-0000-1000-8000-00805f9b34fb"
HR_MEASUREMENT="00002a37-0000-1000-8000-00805f9b34fb"
probing=None

def candidates(devices,registered,manual):
    # Names are discovery hints only. Never reassign a binding using a name.
    result={}
    for device,adv in devices.values():
        name=(adv.local_name or device.name or "").casefold()
        heart=any(u.lower() in (HR_SERVICE,"180d") for u in adv.service_uuids or ())
        hint=any(word in name for word in ("heartcast","amazfit","t-rex","zepp","garmin","forerunner"))
        if device.address in registered or (manual and (heart or hint)):
            result[device.address]=device
    return result

async def verify(device):
    signal=asyncio.Event()
    def read(_,data):
        if pulse(data): signal.set()
    async with BleakClient(device,timeout=10) as client:
        await client.start_notify(HR_MEASUREMENT,read)
        await asyncio.wait_for(signal.wait(),12)

async def scan():
    global found
    while True:
        try:
            wanted=targets(config["pairs"],roster)
            pairing=scan_request.is_set()
            if pairing or any(k not in tasks for k in wanted):
                devices=await BleakScanner.discover(timeout=4,return_adv=True)
                seen=candidates(devices,set(wanted.values()),pairing)
                if pairing:
                    found=list(seen.values())
                    combo["values"]=[(d.name or "워치")+" · "+d.address for d in found]
                    combo.set("")
                    note.set("워치를 선택하세요" if found else "심박 송출을 켜고 다시 검색하세요")
                    scan_request.clear()
                for k,address in list(targets(config["pairs"],roster).items()):
                    if address!=probing and k not in tasks and address in seen and len(tasks)<6:
                        tasks[k]=asyncio.create_task(monitor(k,seen[address]))
        except Exception:
            note.set("블루투스가 켜져 있는지 확인하세요")
            scan_request.clear()
        await asyncio.sleep(1)

def register_key():
    key=secret.get().strip()
    if len(key)!=64: return note.set("관리자 화면에서 발급한 수신기 키를 붙여넣으세요")
    async def check():
        try: await asyncio.to_thread(fetch,key)
        except Exception: return note.set("키 또는 인터넷 연결을 확인하세요")
        reconcile({})
        config["key"]=key
        save()
        secret.delete(0,"end")
        note.set("수신기 등록 완료")
    asyncio.create_task(check())

async def enroll():
    global probing
    if probing is not None: return
    i=combo.current()
    key=config.get("key")
    code=pin.get().strip()
    if not key or i<0 or len(code)!=12: return note.set("수신기 키 등록 후 워치와 회원 코드 12자리를 확인하세요")
    device=found[i]
    address=device.address
    if any(config["pairs"].get(k)==address for k in tasks):
        return note.set("현재 수신 중인 기기입니다. 연결을 해제하고 다시 등록하세요.")
    if address in config["pairs"].values() and not messagebox.askyesno("워치 재등록","이 워치의 기존 연결을 교체할까요?"): return
    enroll_btn["state"]="disabled"
    try:
        probing=address
        note.set("심박 신호 확인 중 · 워치에서 운동을 시작하세요")
        try: await asyncio.wait_for(verify(device),25)
        except Exception:
            return note.set("심박을 받지 못했습니다. 송출 설정 또는 HeartCast 시작 여부를 확인하세요.")
        if key!=config.get("key"): return
        result=await asyncio.to_thread(fetch,key,code)
        if key!=config.get("key"): return
        pairs={k:v for k,v in config["pairs"].items() if v!=address}
        pairs[result["binding"]]=address
        config["pairs"]=pairs
        save()
        reconcile({"session":session,"members":roster})
        pin.delete(0,"end")
        combo.set("")
        note.set("워치 등록 완료 · 참여한 수업에서 자동 연결됩니다")
    except Exception: note.set("등록 실패 · 회원 코드와 인터넷 연결을 확인하세요")
    finally:
        probing=None
        enroll_btn["state"]="normal"

def startup():
    import winreg
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER,r"Software\Microsoft\Windows\CurrentVersion\Run") as h:
        if auto.get(): winreg.SetValueEx(h,"NTAC Watch",0,winreg.REG_SZ,'"'+sys.executable+'"')
        else:
            try: winreg.DeleteValue(h,"NTAC Watch")
            except FileNotFoundError: pass
    config["auto"]=auto.get()
    save()

async def main():
    global root,secret,note,state,scan_request,combo,pin,enroll_btn,auto,found
    root=tk.Tk()
    root.title("NTAC  |  워치 수신기")
    root.configure(bg="#101615")
    root.geometry("800x785")
    scan_request=asyncio.Event()
    found=[]
    state=tk.StringVar(value="수신기 키를 등록하세요")
    note=tk.StringVar()
    auto=tk.BooleanVar(value=config.get("auto",False))
    def label(text="",size=12,color="#d4ebe1",**kw):
        w=tk.Label(root,text=text,font=("Malgun Gothic",size,"bold"),bg="#101615",fg=color,**kw)
        w.pack(pady=6)
        return w
    label("NOLTO   /   WATCH",19,"#caff82")
    label(textvariable=state)
    board=label(size=19,justify="left",height=6)
    label("처음 한 번  ·  관리자 → TV 수업 제어에서 발급한 수신기 키 입력")
    row=ttk.Frame(root);row.pack()
    secret=ttk.Entry(row,width=38,show="*");secret.pack(side="left")
    ttk.Button(row,text="키 저장",command=register_key).pack(side="left")
    ttk.Checkbutton(root,text="Windows 로그인 시 자동 실행",variable=auto,command=startup).pack(pady=9)
    label("회원 등록  ·  한 명씩 심박 전송을 켜고 해당 워치와 본인 코드를 연결하세요")
    label("Garmin · 심박수 전송    /    Amazfit · Heart Rate Push    /    Apple Watch · HeartCast 시작",10)
    label("Apple은 iPhone과 워치에서 HeartCast를 열고 iPhone의 송출 기기를 선택하세요.",10)
    row=ttk.Frame(root);row.pack()
    ttk.Button(row,text="워치 검색",command=lambda:(scan_request.set(),note.set("검색 중…"))).pack(side="left")
    combo=ttk.Combobox(row,width=33,state="readonly");combo.pack(side="left")
    pin=ttk.Entry(row,width=15);pin.pack(side="left")
    enroll_btn=ttk.Button(row,text="회원 등록",command=lambda:asyncio.create_task(enroll()))
    enroll_btn.pack(side="left")
    label(textvariable=note,color="#caff82")
    label("최소화해도 연결됩니다. 창을 닫으면 수신이 중지됩니다.",10)
    from bridge import LocalBoard
    board_window=None
    def show_board():
        nonlocal board_window
        if board_window is None: board_window=LocalBoard()
        board_window.show()
    ttk.Button(root,text="W01 · 로컬 TV 검토",command=show_board).pack()
    closed=asyncio.Event()
    root.protocol("WM_DELETE_WINDOW",closed.set)
    workers=[asyncio.create_task(poll()),asyncio.create_task(scan())]
    while not closed.is_set():
        lines=[]
        for k,name in list(roster.items())[:6]:
            ts,bpm=samples.get(k,(0,None))
            value=f"{bpm} BPM" if bpm and time.monotonic()-ts<=5 else "신호 대기" if k in config["pairs"] else "등록 필요"
            lines.append(name[:14]+"     "+value)
        board.config(text="\n".join(lines) or "—")
        if board_window: board_window.update(session,roster,samples)
        root.update()
        await asyncio.sleep(.1)
    for job in workers+list(tasks.values()): job.cancel()
    if board_window: board_window.close()
    root.destroy()

if __name__=="__main__":
    from bleak import BleakClient, BleakScanner
    import win32crypt,ctypes
    from station_config import URL,KEY
    if ctypes.windll.kernel32.CreateMutexW(None,False,"Local\\NTACWatchStation") and ctypes.windll.kernel32.GetLastError()==183:
        sys.exit()
    path=Path(os.environ["LOCALAPPDATA"])/"NTACWatch"/"station.dat"
    config=json.loads(win32crypt.CryptUnprotectData(path.read_bytes(),None,None,None,1)[1]) if path.exists() else {"pairs":{}}
    tasks,samples,roster,session={},{},{},None
    if "--check" in sys.argv:
        import bleak.backends.winrt.scanner, bleak.backends.winrt.client
        assert URL.startswith("https://") and KEY
        sys.exit()
    asyncio.run(main())
