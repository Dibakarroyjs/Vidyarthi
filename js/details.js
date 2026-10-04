import { initializeApp } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCgmw9tm4EVdFFDB6xPdwiTl8axLzpRc",
    authDomain: "attendance-calculator-ebaca.firebaseapp.com",
    projectId: "attendance-calculator-ebaca",
    storageBucket: "attendance-calculator-ebaca.firebasestorage.app",
    messagingSenderId: "995203712134",
    appId: "1:995203712134:web:cc768185bb274bfd5dbd07",
    measurementId: "G-YE7S5M88CZ"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const params = new URLSearchParams(location.search);
const studentName = params.get("name") || "";
const studentRoll = params.get("roll") || "";
const studentReg = params.get("reg") || "";
const studentPhone = params.get("phone") || "";

document.getElementById("studentName").textContent = studentName;
document.getElementById("studentRoll").textContent = studentRoll;
document.getElementById("studentReg").textContent = studentReg;
document.getElementById("studentPhone").textContent = studentPhone;

const studentDocId =
    studentRoll.trim().toLowerCase();

const addSubject = document.getElementById("addSubject");
const subjectTableBody = document.getElementById("subjectTableBody");

let autoSaveTimer;


// ---------- AUTH ----------
onAuthStateChanged(auth, user => {
    if (!user) return location.href = "Login.html";
    loadAttendance();
});


// ---------- ROW ----------
function buildRow({
    name = "",
    total = "",
    present = "",
    editableName = true
} = {}) {

    const row = document.createElement("tr");

    row.innerHTML = `
        <td>${editableName
            ? `<input type="text" class="subject-name"
                placeholder="Subject Name" value="${name}">`
            : name}</td>

        <td><input type="number" class="total-classes"
            min="0" value="${total}"></td>

        <td><input type="number" class="present-classes"
            min="0" value="${present}"></td>

        <td class="attendance">0%</td>

        <td class="subject-result">—</td>

        <td><button class="delete-subject">×</button></td>
    `;

    return row;
}


// ---------- DEFAULT SUBJECTS ----------
function renderDefaultSubjects() {

    const defaults = [
        "Financial Management(DSC301)",
        "Financial Institutions and Services(DSC302)",
        "Indirect Tax Law(DSC303)",
        "Business Mathematics(DSM301)",
        "Economy of North-East India(DSM302)"
    ];

    subjectTableBody.innerHTML = "";

    defaults.forEach(name =>
        subjectTableBody.appendChild(
            buildRow({ name, editableName: false })
        )
    );

    calculateOverall();
}


// ---------- ADD SUBJECT ----------
addSubject.addEventListener("click", () => {

    subjectTableBody.appendChild(buildRow());

    scheduleAutoSave();
});


// ---------- AUTO SAVE ----------
function scheduleAutoSave() {

    clearTimeout(autoSaveTimer);

    autoSaveTimer = setTimeout(saveAttendance, 800);
}


// ---------- INPUT ----------
subjectTableBody.addEventListener("input", event => {

    const row = event.target.closest("tr");

    if (!row) return;

    if (
        event.target.matches(
            ".total-classes, .present-classes"
        )
    ) {
        calculateRow(row);
        calculateOverall();
    }

    scheduleAutoSave();
});


// ---------- CALCULATE ROW ----------
function calculateRow(row) {

    const total = Number(
        row.querySelector(".total-classes")?.value
    );

    const present = Number(
        row.querySelector(".present-classes")?.value
    );

    const attendance = row.querySelector(".attendance");
    const result = row.querySelector(".subject-result");

    if (!attendance || !result) return;

    if (!total || total <= 0) {

        attendance.textContent = "0%";
        result.textContent = "—";

        return;
    }

    const percentage = present / total * 100;

    attendance.textContent =
        percentage.toFixed(1) + "%";

    result.textContent =
        percentage >= 75 ? "✓ Pass" : "× Fail";
}


// ---------- SUBJECT NAME ----------
function getSubjectName(row) {

    const input = row.querySelector(".subject-name");

    return input
        ? input.value.trim()
        : row.querySelector("td").textContent.trim();
}


// ---------- COLLECT DATA ----------
function collectSubjectStats() {

    const subjectsData = [];
    const failedSubjects = [];

    let totalClassesAll = 0;
    let presentClassesAll = 0;
    let validSubjects = 0;

    subjectTableBody.querySelectorAll("tr").forEach(row => {

        const total = Number(
            row.querySelector(".total-classes")?.value
        );

        const present = Number(
            row.querySelector(".present-classes")?.value
        );

        if (isNaN(total) || isNaN(present)) return;

        const subjectName = getSubjectName(row);

        if (total > 0) {

            validSubjects++;

            totalClassesAll += total;
            presentClassesAll += present;

            const percentage = present / total * 100;

            if (percentage < 75) {
                failedSubjects.push(
                    `${subjectName} — ${percentage.toFixed(1)}%`
                );
            }
        }

        subjectsData.push({
            subject: subjectName,
            totalClasses: total,
            presentClasses: present
        });
    });

    const average = totalClassesAll
        ? presentClassesAll / totalClassesAll * 100
        : 0;

    return {
        subjectsData,
        failedSubjects,
        average,
        validSubjects
    };
}


// ---------- OVERALL ----------
function calculateOverall() {

    const {
        failedSubjects,
        average,
        validSubjects
    } = collectSubjectStats();

    document.getElementById("overallAverage").textContent =
        average.toFixed(1) + "%";

    const finalResult =
        document.getElementById("finalResult");

    if (!validSubjects) {

        finalResult.innerHTML = "—";

    } else if (!failedSubjects.length) {

        finalResult.innerHTML =
            "✓ PASS<br>✓ ELIGIBLE";

    } else {

        finalResult.innerHTML =
            "× NOT ELIGIBLE<br><br>" +
            "Below 75%:<br>" +
            failedSubjects.join("<br>");
    }
}


// ---------- DELETE ----------
subjectTableBody.addEventListener("click", event => {

    if (event.target.classList.contains("delete-subject")) {

        event.target.closest("tr").remove();

        calculateOverall();
        scheduleAutoSave();
    }
});


// ---------- SAVE ----------
async function saveAttendance() {

    const user = auth.currentUser;

    if (!user || !studentName || !studentRoll) {
        return false;
    }

    const {
        subjectsData,
        failedSubjects,
        average,
        validSubjects
    } = collectSubjectStats();

    const data = {
        name: studentName,
        roll: studentRoll,
        attendance: {
            roll: studentRoll,
            average,
            eligible:
                !failedSubjects.length && validSubjects > 0,
            failedSubjects,
            subjects: subjectsData
        }
    };

    if (studentReg) data.regNo = studentReg;
    if (studentPhone) data.phone = studentPhone;

    try {

        await setDoc(
            doc(
                db,
                "users",
                user.uid,
                "students",
                studentDocId
            ),
            data,
            { merge: true }
        );

        console.log("Attendance auto-saved.");

        return true;

    } catch (error) {

        console.error(
            "Firestore save error:",
            error
        );

        return false;
    }
}


// ---------- LOAD ----------
async function loadAttendance() {

    const user = auth.currentUser;

    if (!user || !studentName || !studentRoll) {
        return renderDefaultSubjects();
    }

    try {

        const snapshot = await getDoc(
            doc(
                db,
                "users",
                user.uid,
                "students",
                studentDocId
            )
        );

        const data =
            snapshot.exists()
                ? snapshot.data()
                : null;

        const subjects =
            data?.attendance?.subjects;

        if (!Array.isArray(subjects) || !subjects.length) {
            return renderDefaultSubjects();
        }

        subjectTableBody.innerHTML = "";

        subjects.forEach(subject => {

            const row = buildRow({
                name: subject.subject || "",
                total: subject.totalClasses ?? "",
                present: subject.presentClasses ?? ""
            });

            subjectTableBody.appendChild(row);

            calculateRow(row);
        });

        calculateOverall();

    } catch (error) {

        console.error(
            "Firestore load error:",
            error
        );

        renderDefaultSubjects();

        alert("Attendance load nahi ho paya.");
    }
}