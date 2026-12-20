# GPT-6 Codex · 기존 제품 susup_probation/rule.py의 Book과 261210 임계값. 실행 이력 단위는 안건과 업무.
import copy
DEFAULTS={'version': '261210', 'tasks': ['조항·약정 기준 판독', '준수 여부 판단', '숫자 계산·대조'], 'shrink_major': {'count': 1}, 'shrink_rate': {'window_cases': 40, 'window_quarters': 4, 'k_first_year': 5, 'k_full': 5}, 'alert_run': {'m': {'준수 여부 판단': 3, '조항·약정 기준 판독': None, '숫자 계산·대조': None}}, 'alert_unread': {'threshold': 10, 'window_cases': 40, 'assumed': True}, 'kinds': {'kept_checked': '원문 열람 후 확정', 'kept_unchecked': '원문 미열람 확정', 'kept_note': '확정 + 검토 의견', 'changed': '판단 변경', 'major': '중대 오류'}, 'major_kinds': ['판독 기준 오독', '준수 오판', '계산·전사 오류', '초안의 잘못된 조항·수치·준수 단정']}
KINDS = ("kept_checked", "kept_unchecked", "kept_note", "changed", "major")
CHANGE = ("changed", "major")



def classify(opened: bool, substantive_edit: bool = False, note: bool = False, major: bool = False) -> str:
    """운용역이 한 일 → 가름 하나(계획 2-7 예 표). 한 건은 한 가름: 중대 오류 > 판단 변경 > 확정 + 검토 의견 > 확정(열람 있음/없음).
    substantive_edit: 판정을 바꿨거나 요청 기간·수신인·요청 자료·인용 조항을 고침. 띄어쓰기·표현 다듬기는 아님."""
    if major:
        return "major"
    if substantive_edit:
        return "changed"
    if note:
        return "kept_note"
    return "kept_checked" if opened else "kept_unchecked"


def _task0() -> dict:
    return {"counts": {k: 0 for k in KINDS}, "streak": 0, "scope": "base", "run": 0, "run_alerted": False,
            "hist": [], "unread_on": False, "last_eval": None, "scope_reason": None}


class Book:
    """업무마다 상태를 들고 건을 하나씩 받는다. 숫자는 모두 cfg에서."""

    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.tasks = {t: _task0() for t in cfg["tasks"]}
        self.seen: set = set()
        self.quarter = 0
        self.log: list[dict] = []          # 넓힘·거둠·알림·평가 기록(시간 순)

    # ---- 창
    def window(self, task: str) -> list[dict]:
        sr = self.cfg["shrink_rate"]
        q0 = self.quarter - sr["window_quarters"] + 1
        h = [x for x in self.tasks[task]["hist"] if x["quarter"] >= q0]
        return h[-sr["window_cases"]:]

    def window_view(self, task: str) -> dict:
        sr = self.cfg["shrink_rate"]
        w = self.window(task)
        filled = len(w) >= sr["window_cases"]
        return {"n": len(w), "changed": sum(1 for x in w if x["kind"] in CHANGE),
                "unread": sum(1 for x in w if x["kind"] == "kept_unchecked"),
                "filled": filled, "k": sr["k_full"] if filled else sr["k_first_year"],
                "marks": [x["kind"] for x in w]}

    # ---- 분기 끝
    def quarter_end(self, q: int) -> None:
        if q < self.quarter:
            return
        self.quarter = q
        for t, s in self.tasks.items():
            wv = self.window_view(t)
            hit = wv["changed"] >= wv["k"]
            s["last_eval"] = {"quarter": q, "changed": wv["changed"], "n": wv["n"], "k": wv["k"], "hit": hit}
            self.log.append({"type": "eval", "task": t, "quarter": q, "changed": wv["changed"], "n": wv["n"], "k": wv["k"], "hit": hit,
                             "scope": s["scope"]})
            if hit:
                self._shrink(t, "rate")
        self.quarter = q + 1

    def _shrink(self, task: str, why: str) -> None:
        s = self.tasks[task]
        s["scope"] = "base"
        s["scope_reason"] = why
        s["streak"] = 0
        self.log.append({"type": "shrink", "task": task, "why": why, "quarter": self.quarter, "at": len(self.seen)})

    # ---- 건 하나
    def add(self, ev: dict) -> None:
        if "quarter_end" in ev:
            self.quarter_end(ev["quarter_end"])
            return
        q = ev["quarter"]
        if self.quarter and q > self.quarter:
            for qq in range(self.quarter, q):
                self.quarter_end(qq)
        self.quarter = max(self.quarter, q)
        task, kind = ev["task"], ev["kind"]
        if kind not in KINDS:
            raise ValueError(f"모르는 가름: {kind}")
        s = self.tasks[task]
        key = (task, ev["case"])
        if key in self.seen:                       # 재실행: 한 건으로
            self.log.append({"type": "rerun", "task": task, "case": ev["case"]})
            if kind == "major":
                self._shrink(task, "major")
            return
        self.seen.add(key)
        s["counts"][kind] += 1
        s["hist"].append({"quarter": q, "kind": kind})
        # 채택 수는 권한을 열지 않는다. 의미가 같은 교정은 이전 기록을 보존한다.
        if kind=="kept_checked":s["streak"]+=1
        elif kind!="kept_note":s["streak"]=0
        # 중대 오류
        if kind == "major" and s["counts"]["major"]:
            self._shrink(task, "major")
        # 분기 중 알림(상태 안 바꿈)
        m = self.cfg["alert_run"]["m"].get(task)
        if kind in CHANGE:
            s["run"] += 1
        else:
            s["run"] = 0
            s["run_alerted"] = False
        if m and s["run"] >= m and not s["run_alerted"]:
            s["run_alerted"] = True
            self.log.append({"type": "alert_run", "task": task, "run": s["run"], "m": m, "quarter": q})
        # 열람 없음 알림(상태 안 바꿈)
        au = self.cfg["alert_unread"]
        un = self.window_view(task)["unread"]
        if un >= au["threshold"] and not s["unread_on"]:
            s["unread_on"] = True
            self.log.append({"type": "alert_unread", "task": task, "unread": un, "threshold": au["threshold"], "quarter": q})
        elif un < au["threshold"]:
            s["unread_on"] = False

    def view(self) -> dict:
        out = {}
        for t, s in self.tasks.items():
            out[t] = {**s["counts"], "streak": s["streak"], "scope": s["scope"], "scope_reason": s["scope_reason"],
                      "window": self.window_view(t), "last_eval": copy.deepcopy(s["last_eval"])}
        return out


