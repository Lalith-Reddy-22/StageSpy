const fetch = require("node-fetch");
const FormData = require("form-data");
const fs = require("fs");

const BASE_URL = "http://localhost:4000";

// Create a run
async function createRun() {
    const res = await fetch(`${BASE_URL}/runs`, {
        method: "POST",
    });
    return res.json();
}

// Upload snapshot
async function uploadSnapshot(filePath, { runId, name, viewport }) {
    const form = new FormData();

    form.append("image", fs.createReadStream(filePath));
    form.append("runId", runId);
    form.append("name", name);
    form.append("viewport", viewport);

    const res = await fetch(`${BASE_URL}/snapshots`, {
        method: "POST",
        body: form,
    });

    return res.json();
}

module.exports = {
    createRun,
    uploadSnapshot,
};
