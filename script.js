const KEY = "portfolio-guestbook";
const form = document.getElementById("gbForm");
const nameInput = document.getElementById("gbName");
const msgInput = document.getElementById("gbMsg");
const list = document.getElementById("gbList");
const count = document.getElementById("gbCount");

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
}
function save(entries) {
  try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch {}
}

function render() {
  const entries = load();
  list.innerHTML = "";
  if (!entries.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "아직 남겨진 글이 없어요. 첫 번째 방문자가 되어 주세요!";
    list.appendChild(li);
    return;
  }
  entries.forEach((e) => {
    const li = document.createElement("li");
    li.className = "entry";

    const head = document.createElement("div");
    head.className = "entry-head";
    const name = document.createElement("span");
    name.className = "entry-name";
    name.textContent = e.name;
    const date = document.createElement("span");
    date.className = "entry-date";
    date.textContent = new Date(e.time).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
    head.append(name, date);

    const msg = document.createElement("p");
    msg.className = "entry-msg";
    msg.textContent = e.msg;

    const del = document.createElement("button");
    del.className = "entry-del";
    del.type = "button";
    del.textContent = "삭제";
    del.setAttribute("aria-label", e.name + "님의 글 삭제");
    del.addEventListener("click", () => {
      if (!confirm("이 글을 삭제할까요?")) return;
      save(load().filter((x) => x.time !== e.time));
      render();
    });

    li.append(head, msg, del);
    list.appendChild(li);
  });
}

msgInput.addEventListener("input", () => { count.textContent = msgInput.value.length; });

form.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const name = nameInput.value.trim();
  const msg = msgInput.value.trim();
  if (!name || !msg) return;
  const entries = load();
  entries.unshift({ name, msg, time: Date.now() });
  save(entries);
  form.reset();
  count.textContent = "0";
  render();
});

render();
