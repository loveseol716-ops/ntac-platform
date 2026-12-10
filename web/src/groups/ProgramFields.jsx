import DesignGuard, { useDesignReference } from "./DesignGuard.jsx";
import { designRule, defaultDesignMovement, percentRange, designPrescriptionMode, technicalLift } from "./designRules.js";
import { coreExercises, coreMovement, setRpe, isPercentPrescription } from "./coreLifts.js";
import { useMemo } from "react";
import { editProgram, newMovement } from "./blockGoals.js";
import ExerciseSearch from "./ExerciseSearch.jsx";
const NO_GOALS = [];
export default function ProgramFields({
  form: original,
  date,
  classType,
  set: setField,
  onChange,
  goals = NO_GOALS,
  exercises,
  showKeyDescription = true,
}) {
  const available = useMemo(() => coreExercises(exercises), [exercises]);
  const form = original;
  const type=classType||form.class_type_id,rule=designRule(date,type);
  const reference=useDesignReference(date,type);
  const set = (key, value) => onChange ? onChange(editProgram(form, key, value)) : setField(key, value);
  const movement = (id, patch) =>
    set(
      "movements",
      form.movements.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    );
  return (
    <>
      <label>
        오늘의 프로그램
        <textarea
          rows={5}
          maxLength={10000}
          value={form.description || ""}
          onChange={(e) => set("description", e.target.value)}
          placeholder={"Warm-up\nMain\nFinisher"}
        />
      </label>
      {type === "gentle_sweat" && <p className="g-muted">
        프로그램 본문에 <code>row 1,000m @ -5s Threshold</code>처럼 쓰면 개인별 목표 페이스를 계산해요.
        <code> @+10</code>은 TT보다 10초 느리게, <code>@+5~+10</code>은 5~10초 느리게예요.
        장비나 처방이 같으면 <code>ski / row / bike 4min @+5~+10</code>처럼 한 줄에 쓸 수 있어요.
      </p>}
      {showKeyDescription && <label className="g-key-description-field">
        Key Description · 관리자 전용
        <small>수업의 의도, 훈련 목적, 목표 강도와 코칭 포인트를 적어 주세요. 멤버에게는 공개되지 않아요.</small>
        <textarea rows={4} maxLength={4000} value={form.key_description || ""}
          onChange={(e) => set("key_description", e.target.value)}
          placeholder={"예: 하이록스 전 피로를 낮추면서 전환 감각 유지\n목표: RPE 6~7, 후반에도 일정한 페이스\n코칭: 초반 과속을 막고 호흡과 동작 품질 확인"} />
      </label>}
      <DesignGuard program={form} date={date} type={type} rule={rule} {...reference} onChange={value=>onChange ? onChange(value) : set("movements",value.movements)} />
      <div className="g-heading">
        <h3>추천 중량을 받을 핵심 운동</h3>
        <small>{form.movements.length}/20</small>
      </div>
      <p className="g-muted">핵심 바벨 종목 · kg · 바벨 포함 총중량으로 고정돼요. 실제 중량·반복 수·운동별 RPE 기록은 다음 추천에 활용해요.</p>
      {form.movements.map((m, i) => (
        <section className="g-record-movement" key={m.id}>
          <div className="g-heading">
            <strong>운동 {i + 1}{m.label ? ` · ${m.label}` : ""}</strong>
            <button
              type="button"
              onClick={() =>
                set(
                  "movements",
                  form.movements.filter((x) => x.id !== m.id),
                )
              }
            >
              삭제
            </button>
          </div>
          <div className="g-fields">
            <label>
              표준 종목
              <select
                required
                value={m.exercise_id}
                onChange={(e) =>
                  movement(m.id, coreMovement({
                    ...m, training_type: "strength",
                    exercise_id: e.target.value,
                    label:
                      exercises.find((x) => x.id === e.target.value)?.name ||
                      "",
                  }))
                }
              >
                <option value="">종목 선택</option>
                {m.exercise_id && !available.some((e) => e.id === m.exercise_id) && <option value={m.exercise_id} disabled>{m.label || m.exercise_id} · 기존 종목</option>}
                {available.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {m.training_type === "strength" && (
            <>
              <label>추천 중량 기준
                <select value={m.prescription_mode || "rpe"} onChange={(e)=>movement(m.id,designPrescriptionMode(m,e.target.value,rule))}>
                  <option value="rpe">목표 RPE</option><option value="percent_1rm">%1RM · 기준 최대중량 대비</option>
                </select>
              </label>
              {m.sets.map((s, j) => (
                <div className="g-set-prescription" key={j}>
                  <b>{j + 1}세트</b>
                  <label>
                    반복 수
                    <input
                      aria-label={`운동 ${i + 1} ${j + 1}세트 반복 수`}
                      required
                      type="number"
                      min={1}
                      max={30}
                      value={s.reps}
                      onChange={(e) =>
                        movement(m.id, {
                          target_reps:
                            j === 0 ? Number(e.target.value) : m.target_reps,
                          sets: m.sets.map((x, k) =>
                            k === j
                              ? { ...x, reps: Number(e.target.value) }
                              : x,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    {isPercentPrescription(m) ? "목표 %1RM" : "목표 RPE"}
                    <input
                      aria-label={`운동 ${i + 1} ${j + 1}세트 ${isPercentPrescription(m) ? "%1RM" : "RPE"}`}
                      required
                      type="number"
                      min={isPercentPrescription(m) ? 1 : 5}
                      max={isPercentPrescription(m) ? 100 : 10}
                      step={isPercentPrescription(m) ? 1 : 0.5}
                      value={isPercentPrescription(m) ? (s.percent_1rm ?? "") : setRpe(s)}
                      onChange={(e) =>
                        movement(m.id, {
                          sets: m.sets.map((x, k) =>
                            k === j ? { ...x, ...(isPercentPrescription(m) ? {percent_1rm: e.target.value==="" ? "" : Number(e.target.value)} : {rir: 10 - Number(e.target.value)}) } : x,
                          ),
                        })
                      }
                    />
                    {rule?.rpe&&!technicalLift(m.exercise_id)&&isPercentPrescription(m)&&<small>주차 참고 범위 {percentRange(s.reps,rule.rpe).join('~')}% · 현재 추정식 환산</small>}
                  </label>
                  <button
                    type="button"
                    disabled={m.sets.length === 1}
                    onClick={() =>
                      movement(m.id, { sets: m.sets.filter((_, k) => k !== j) })
                    }
                  >
                    세트 삭제
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={m.sets.length >= 12}
                onClick={() =>
                  movement(m.id, { sets: [...m.sets, { ...m.sets.at(-1) }] })
                }
              >
                + 세트 추가
              </button>
              <p className="g-muted">{isPercentPrescription(m) ? "등록된 1RM 또는 최근 기록의 추정 1RM으로 계산해요. 기준이 없으면 공백이에요. 최근 기록 기반 자동 증량은 최대 5%로 제한돼요." : "목표 RPE에 맞춰 추천해요. 기준 기록이 없으면 코치가 시작 중량을 확인해요."}</p>
            </>
          )}
        </section>
      ))}
      <ExerciseSearch exercises={available} disabled={form.movements.length >= 20}
        label="+ 핵심 운동 추가" onSelect={(e) => set("movements", [...form.movements, rule ? defaultDesignMovement(e,rule,reference.reference) : coreMovement(newMovement(e))])} />
    </>
  );
}
