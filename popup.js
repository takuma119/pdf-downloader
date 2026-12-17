const GROUP_COLORS = {
  grey: "#5f6368",
  blue: "#1a73e8",
  red: "#d93025",
  yellow: "#f9ab00",
  green: "#1e8e3e",
  pink: "#d01884",
  purple: "#9334e6",
  cyan: "#007b83",
  orange: "#e8710a"
};

document.addEventListener("DOMContentLoaded", async () => {
  const listEl = document.getElementById("list");
  const countEl = document.getElementById("count");
  const downloadBtn = document.getElementById("downloadBtn");
  const groupSection = document.getElementById("groupSection");
  const groupChipsEl = document.getElementById("groupChips");

  const tabs = await chrome.tabs.query({ currentWindow: true });

  const pdfTabs = tabs.filter((tab) => {
    if (!tab.url) return false;
    try {
      const urlObj = new URL(tab.url);
      return urlObj.pathname.toLowerCase().endsWith(".pdf");
    } catch {
      return false;
    }
  });

  countEl.textContent = `${pdfTabs.length}件`;

  if (pdfTabs.length === 0) {
    listEl.innerHTML = '<div class="empty">開いているPDFタブが見つかりません</div>';
    return;
  }

  const groupIds = [...new Set(pdfTabs.map((t) => t.groupId).filter((id) => id !== -1))];
  const groupMap = new Map();

  if (groupIds.length > 0 && chrome.tabGroups) {
    for (const id of groupIds) {
      try {
        const groupInfo = await chrome.tabGroups.get(id);
        groupMap.set(id, {
          id,
          title: groupInfo.title || "名称未設定グループ",
          color: GROUP_COLORS[groupInfo.color] || "#5f6368"
        });
      } catch {
        // skip
      }
    }
  }

  if (groupMap.size > 0) {
    groupSection.style.display = "block";

    const hasUngrouped = pdfTabs.some((t) => t.groupId === -1);
    const filterTargets = [...groupMap.values()];
    if (hasUngrouped) {
      filterTargets.push({ id: -1, title: "グループなし", color: "#888888" });
    }

    filterTargets.forEach((grp) => {
      const chipLabel = document.createElement("label");
      chipLabel.className = "group-chip";

      const grpCheckbox = document.createElement("input");
      grpCheckbox.type = "checkbox";
      grpCheckbox.checked = true;
      grpCheckbox.dataset.groupId = String(grp.id);

      const dot = document.createElement("span");
      dot.className = "color-dot";
      dot.style.backgroundColor = grp.color;

      const text = document.createTextNode(grp.title);

      grpCheckbox.addEventListener("change", (e) => {
        const isChecked = e.target.checked;
        const targetBoxes = listEl.querySelectorAll(
          `input[type="checkbox"][data-group-id="${grp.id}"]`
        );
        targetBoxes.forEach((box) => {
          box.checked = isChecked;
        });
        updateButtonState();
      });

      chipLabel.appendChild(grpCheckbox);
      chipLabel.appendChild(dot);
      chipLabel.appendChild(text);
      groupChipsEl.appendChild(chipLabel);
    });
  }

  pdfTabs.forEach((tab, index) => {
    const item = document.createElement("div");
    item.className = "item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `pdf-${index}`;
    checkbox.value = tab.url;
    checkbox.checked = true;
    checkbox.dataset.groupId = String(tab.groupId);

    checkbox.addEventListener("change", () => {
      syncGroupCheckbox(tab.groupId);
      updateButtonState();
    });

    const label = document.createElement("label");
    label.htmlFor = `pdf-${index}`;

    if (groupMap.has(tab.groupId)) {
      const grp = groupMap.get(tab.groupId);
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.style.backgroundColor = grp.color;
      badge.textContent = grp.title;
      label.appendChild(badge);
    }

    const titleText = tab.title || decodeURIComponent(tab.url.split("/").pop());
    label.appendChild(document.createTextNode(titleText));

    item.appendChild(checkbox);
    item.appendChild(label);
    listEl.appendChild(item);
  });

  function syncGroupCheckbox(groupId) {
    const grpBox = groupChipsEl.querySelector(`input[data-group-id="${groupId}"]`);
    if (!grpBox) return;
    const members = [...listEl.querySelectorAll(`input[data-group-id="${groupId}"]`)];
    const checkedCount = members.filter((m) => m.checked).length;
    grpBox.checked = checkedCount === members.length;
    grpBox.indeterminate = checkedCount > 0 && checkedCount < members.length;
  }

  function updateButtonState() {
    const checkedCount = listEl.querySelectorAll('input[type="checkbox"]:checked').length;
    downloadBtn.disabled = checkedCount === 0;
    downloadBtn.textContent = checkedCount > 0
      ? `選択したPDFをダウンロード (${checkedCount}件)`
      : "選択したPDFをダウンロード";
  }

  updateButtonState();

  downloadBtn.addEventListener("click", () => {
    const checkedBoxes = listEl.querySelectorAll('input[type="checkbox"]:checked');
    checkedBoxes.forEach((box) => {
      chrome.downloads.download({
        url: box.value,
        saveAs: false
      });
    });
    window.close();
  });
});
