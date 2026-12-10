import { dbdata, display, read, fileExists, updateFile } from "./includes/file.js";
import { loadDB } from "./includes/db.js";
const { confirm } = window.__TAURI__.dialog

const status = await fileExists(dbdata);

async function populateFields(bSetType, bOnlyType = false) {
	if (!status)
		return;

	const parsedData = await read(dbdata);

	if (bSetType)
		document.getElementById("type").value = parsedData[0];
	else if (document.getElementById("type").value != parsedData[0])
		return;

	if (bOnlyType)
		return;

	if (parsedData[0] == "sqlite") {
		document.getElementById("dbname").value = parsedData[1];
	}
	else {
		document.getElementById("hostname").value = parsedData[1];
		document.getElementById("username").value = parsedData[2];
		document.getElementById("password").value = parsedData[3];
		document.getElementById("dbname").value = parsedData[4];
	}
}

let dropdown = document.getElementById("type");
dropdown.addEventListener("change", displayForm, false);

async function displayForm() {
	const form = document.querySelector("form");
	form.innerHTML = "";

	if (dropdown.value == "sqlite") {
		const pdbname = document.createElement("p");
		pdbname.innerHTML = "Database Name";
		form.appendChild(pdbname);
		const idbname = document.createElement("input");
		idbname.id = "dbname";
		idbname.required = true;
		form.appendChild(idbname);
	}
	else {
		const phostname = document.createElement("p");
		phostname.innerHTML = "Hostname";
		form.appendChild(phostname);
		const ihostname = document.createElement("input");
		ihostname.id = "hostname";
		ihostname.required = true;
		form.appendChild(ihostname);

		const pusername = document.createElement("p");
		pusername.innerHTML = "Username";
		form.appendChild(pusername);
		const iusername = document.createElement("input");
		iusername.id = "username";
		iusername.required = true;
		form.appendChild(iusername);

		const ppassword = document.createElement("p");
		ppassword.innerHTML = "Password (optional)";
		form.appendChild(ppassword);
		const ipassword = document.createElement("input");
		ipassword.id = "password";
		ipassword.required = false;
		form.appendChild(ipassword);

		const pdbname = document.createElement("p");
		pdbname.innerHTML = "Database Name";
		form.appendChild(pdbname);
		const idbname = document.createElement("input");
		idbname.id = "dbname";
		idbname.required = true;
		form.appendChild(idbname);
	}

	const button = document.createElement("input");
	button.type = "submit";
	button.innerHTML = "Submit";
	form.appendChild(button);

	await populateFields(false);
}

await populateFields(true, true);
displayForm();

addEventListener("submit", (event) => {
	event.preventDefault();

	save();
});

async function save() {
	let type = dropdown.value;
	let dbname = document.getElementById("dbname").value;
	let content = "";
	let bSuccess = true;

	if (type == "sqlite") {
		if (dbname) {
			if (!dbname.toLowerCase().includes(".db"))
				dbname += ".db";

			content = type + "," + dbname;
		}
		else
			bSuccess = false;
	}
	else {
		let host = document.getElementById("hostname").value;
		let username = document.getElementById("username").value;
		let password = document.getElementById("password").value;

		if (host && dbname)
			content = type + "," + host + "," + username + "," + password + "," + dbname;
		else
			bSuccess = false;
	}

	if (bSuccess && !await updateFile(dbdata, content))
		bSuccess = false;

	let message = document.getElementById("message");
	message.classList.remove(...message.classList);
	if (bSuccess) {
		if (!await createTables(message))
			return;
	}
	else {
		message.classList.add("failure");
		message.innerHTML = "Failed to save";
	}
}

document.getElementById("dropTable").onclick = async () => {
	if (!await confirm("Are you sure you want to reset all tables?", {title: "Reset Tables", kind: "warning"}))
		return;

	let message = document.getElementById("message");
	message.classList.remove(...message.classList);

	try {
		const db = await loadDB();

		if (typeof db == "string")
			throw db;

		await db.execute("DROP TABLE IF EXISTS Advertisers");
		await db.execute("DROP TABLE IF EXISTS Invoices");
		await db.execute("DROP TABLE IF EXISTS Payments");
		if (!await createTables(message))
			return;

		message.classList.add("success");
		message.innerHTML = "Reset tables";
	} catch(error) {
		message.classList.add("failure");
		message.innerHTML = error;
	}
}

async function createTables(message) {
	try {
		const db = await loadDB();

		if (typeof db == "string")
			throw db;

		let type = dropdown.value;

		let autoincrement = "AUTOINCREMENT"
		if (type == "mysql")
			autoincrement = "AUTO_INCREMENT";
		else if (type == "postgres")
			autoincrement = "SERIAL";
		
		await db.execute(`CREATE TABLE IF NOT EXISTS Advertisers (id INTEGER PRIMARY KEY ${autoincrement}, name VARCHAR(160) NOT NULL, UNIQUE(name))`);
		await db.execute("CREATE TABLE IF NOT EXISTS Invoices (invoiceNo VARCHAR(32) PRIMARY KEY, advertiserID INTEGER NOT NULL, amount REAL NOT NULL, vat REAL NOT NULL, date DATE NOT NULL, dueDate DATE NOT NULL, charity BOOLEAN NOT NULL, FOREIGN KEY (advertiserID) REFERENCES Advertisers(id) ON UPDATE CASCADE)");
		await db.execute("CREATE TABLE IF NOT EXISTS Payments (invoiceNo VARCHAR(32), amount REAL NOT NULL, date DATE NOT NULL, PRIMARY KEY (invoiceNo, date), FOREIGN KEY (invoiceNo) REFERENCES Invoices(invoiceNo) ON UPDATE CASCADE)");

		message.classList.add("success");
		message.innerHTML = "Saved";

		return true;
	} catch(error) {
		message.classList.add("failure");
		message.innerHTML = error;

		return false;
	}
}

const company = document.getElementById("company");
const currency = document.getElementById("currency");
company.addEventListener("change", saveDisplay, false);
currency.addEventListener("change", saveDisplay, false);

async function loadDisplay() {
	if (!await fileExists(display))
		await saveDisplay();
	else {
		const parsedData = await read(display);

		company.value = parsedData[0] ? parsedData[0] : "";
		currency.value = parsedData[1];
	}
}
loadDisplay();

async function saveDisplay() {
	let content = company.value + "," + currency.value;

	await updateFile(display, content);
}