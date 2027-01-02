import { MyWatch } from "./WatchPairing.jsx";
import { useEffect, useState } from "react";
import { rpc } from "./api.js";

export default function HeartRateSettings() {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    rpc("group_my_heart_rate").then((data) => {
      if (current) setSettings(data);
    }).catch((e) => {
      if (current) setError(e.message);
    });
    return () => { current = false; };
  }, [attempt]);

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await rpc("group_set_heart_rate", settings);
      setSettings(await rpc("group_my_heart_rate"));
      setMessage("심박 설정을 저장했어요.");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="profile-settings">
      <summary>수업 TV 심박 설정</summary>
      <MyWatch />
      <hr />
      <p className="muted">Pulsoid 심박 위젯 링크를 붙여넣고, 이름과 실시간 심박을 TV에 표시할 때를 선택하세요.</p>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {settings ? (
        <form onSubmit={save}>
          <fieldset disabled={saving}>
            <label>심박 위젯 링크
              <input type="url" autoComplete="off" value={settings.widget_url}
                placeholder="https://pulsoid.net/widget/view/…"
                onChange={(e) => setSettings({ ...settings, widget_url: e.target.value })} />
            </label>
            <label className="check-line">
              <input type="checkbox" checked={settings.share_on_tv}
                onChange={(e) => setSettings({ ...settings, share_on_tv: e.target.checked })} />
              수업 TV에 내 심박 공개
            </label>
            <label className="check-line">
              <input type="checkbox" checked={settings.share_outside_class}
                onChange={(e) => setSettings({ ...settings, share_outside_class: e.target.checked })} />
              수업이 없을 때도 내 심박 공개
            </label>
            <button className="primary full">심박 설정 저장</button>
          </fieldset>
        </form>
      ) : error ? (
        <button type="button" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>다시 불러오기</button>
      ) : <p role="status">심박 설정을 불러오는 중…</p>}
    </details>
  );
}
