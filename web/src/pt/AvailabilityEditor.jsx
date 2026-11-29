import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { checked } from "./api.js";
const defaults = {
  weekday_enabled: true,
  weekday_start: "09:00",
  weekday_end: "18:00",
  weekend_enabled: false,
  weekend_start: "09:00",
  weekend_end: "13:00",
};
export default function AvailabilityEditor({ coach, onApplied }) {
  const [settings, setSettings] = useState(defaults),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    setMessage("");
    checked(
      supabase
        .from("pt_availability_defaults")
        .select("*")
        .eq("coach_id", coach)
        .maybeSingle(),
    )
      .then((row) => {
        if (live) {
          const value = { ...defaults };
          for (const k of Object.keys(value))
            if (row?.[k] != null) value[k] = row[k];
          setSettings(value);
        }
      })
      .catch((e) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [coach]);
  function validate() {
    for (const prefix of ["weekday", "weekend"]) {
      if (!settings[`${prefix}_enabled`]) continue;
      const minutes = (t) => {
          const [h, m] = t.split(":").map(Number);
          return h * 60 + m;
        },
        length =
          minutes(settings[`${prefix}_end`]) -
          minutes(settings[`${prefix}_start`]);
      if (!Number.isFinite(length) || length <= 0 || length % 60)
        throw Error("시작·종료 시간을 60분 단위 범위로 입력해 주세요.");
    }
  }
  async function act(action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      validate();
      await action();
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function patch(key, value) {
    setSettings((s) => ({ ...s, [key]: value }));
  }
  return (
    <details className="availability-editor bulk-availability">
      <summary>예약 가능 시간 설정</summary>
      <p className="pt-muted">
        평일·주말 시간을 한 번 저장하면 오늘부터 35일치 예약 시간이 자동으로 열려요.
      </p>
      {error && (
        <p role="alert" className="pt-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="pt-success">
          {message}
        </p>
      )}
      <fieldset disabled={busy || loading}>
        {[
          ["weekday", "평일 · 월–금"],
          ["weekend", "주말 · 토–일"],
        ].map(([prefix, label]) => (
          <div className="default-time-block" key={prefix}>
            <label className="toggle-line">
              <input
                type="checkbox"
                checked={settings[`${prefix}_enabled`]}
                onChange={(e) => patch(`${prefix}_enabled`, e.target.checked)}
              />
              {label}
              <span>
                {settings[`${prefix}_enabled`] ? "예약 가능" : "휴무"}
              </span>
            </label>
            {settings[`${prefix}_enabled`] && (
              <div className="pt-two">
                <label>
                  {prefix === "weekday" ? "평일 시작" : "주말 시작"}
                  <input
                    type="time"
                    value={settings[`${prefix}_start`].slice(0, 5)}
                    onChange={(e) => patch(`${prefix}_start`, e.target.value)}
                  />
                </label>
                <label>
                  {prefix === "weekday" ? "평일 종료" : "주말 종료"}
                  <input
                    type="time"
                    value={settings[`${prefix}_end`].slice(0, 5)}
                    onChange={(e) => patch(`${prefix}_end`, e.target.value)}
                  />
                </label>
              </div>
            )}
          </div>
        ))}
        <p className="pt-muted">
          이미 잡힌 예약과 직접 열거나 닫은 시간은 유지돼요.
        </p>
        <button
          className="pt-primary apply-range"
          type="button"
          onClick={() =>
            act(async () => {
              await checked(
                supabase.from("pt_availability_defaults").upsert(
                  { coach_id: coach, ...settings },
                  { onConflict: "coach_id" },
                ),
              );
              setMessage("저장했어요. 앞으로도 이 시간표로 예약이 자동으로 열려요.");
              onApplied();
            })
          }
        >
          {busy ? "저장 중…" : "반복 시간표 저장"}
        </button>
      </fieldset>
    </details>
  );
}
