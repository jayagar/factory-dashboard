const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const bodyParser = require("body-parser");

const app = express();

app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public"));

const pool = new Pool({
    user: "postgres",
    host: "localhost",
    database: "postgres",
    password: "admin",
    port: 5432,
});


// Add Duplicate Check API for staff 

app.get("/staff/check/:name", async (req,res)=>{
    const { name } = req.params;

    const result = await pool.query(
        "SELECT * FROM staff WHERE LOWER(name)=LOWER($1)",
        [name]
    );

    res.json({ exists: result.rows.length > 0 });
});

// GET all staff
app.get("/staff", async (req,res)=>{
    try{
        const result = await pool.query(
            "SELECT * FROM staff ORDER BY id"
        );
        res.json(result.rows);
    }catch(err){
        console.log(err);
        res.status(500).send("Server Error");
    }
});


// ADD staff
app.post("/staff", async (req, res) => {
    const { name, department } = req.body;
    const result = await pool.query(
        "INSERT INTO staff(name, department) VALUES($1,$2) RETURNING *",
        [name, department]
    );
    res.json(result.rows[0]);
});

// UPDATE staff
app.put("/staff/:id", async (req, res) => {
    const { id } = req.params;
    const { name, department } = req.body;

    const result = await pool.query(
        "UPDATE staff SET name=$1, department=$2 WHERE id=$3 RETURNING *",
        [name, department, id]
    );
    res.json(result.rows[0]);
});

// DELETE staff
app.delete("/staff/:id", async (req, res) => {
    const { id } = req.params;
    await pool.query("DELETE FROM staff WHERE id=$1", [id]);
    res.send("Deleted");
});

// ================= DEPARTMENT APIs =================

// GET all departments
app.get("/departments", async (req, res) => {
    const result = await pool.query(`
        SELECT d.department_id,
               d.department_name,
               s.name AS department_in_charge
        FROM department d
        LEFT JOIN staff s ON d.staff_id = s.id
        ORDER BY d.department_id
    `);

    res.json(result.rows);
});


// ADD department
app.post("/departments", async (req, res) => {
    const { department_name, staff_id } = req.body;

    const result = await pool.query(
        "INSERT INTO department(department_name, staff_id) VALUES($1,$2) RETURNING *",
        [department_name, staff_id]
    );

    res.json(result.rows[0]);
});


// UPDATE department
app.put("/departments/:id", async (req, res) => {
    const { id } = req.params;
    const { department_name, staff_id } = req.body;

    const result = await pool.query(
        "UPDATE department SET department_name=$1, staff_id=$2 WHERE department_id=$3 RETURNING *",
        [department_name, staff_id, id]
    );

    res.json(result.rows[0]);
});

// DELETE department
app.delete("/departments/:id", async (req, res) => {
    const { id } = req.params;

    await pool.query(
        "DELETE FROM department WHERE department_id=$1",
        [id]
    );

    res.send("Deleted");
});

app.get("/staff-list", async (req, res) => {
    const result = await pool.query(
        "SELECT id, name FROM staff ORDER BY name"
    );
    res.json(result.rows);
});


// machinery API 
app.get("/department-list", async (req, res) => {
    const result = await pool.query(
        "SELECT department_id, department_name FROM department ORDER BY department_name"
    );
    res.json(result.rows);
});

app.get("/machinery", async (req, res) => {
    const result = await pool.query(`
        SELECT m.machinery_id,
               m.machine_name,
               d.department_name
        FROM machinery m
        LEFT JOIN department d
        ON m.department_id = d.department_id
        ORDER BY m.machinery_id
    `);
    res.json(result.rows);
});
app.post("/machinery", async (req, res) => {
    const { machine_name, department_id } = req.body;

    const result = await pool.query(
        "INSERT INTO machinery(machine_name, department_id) VALUES($1,$2) RETURNING *",
        [machine_name, department_id]
    );

    res.json(result.rows[0]);
});
app.put("/machinery/:id", async (req, res) => {
    const { id } = req.params;
    const { machine_name, department_id } = req.body;

    const result = await pool.query(
        "UPDATE machinery SET machine_name=$1, department_id=$2 WHERE machinery_id=$3 RETURNING *",
        [machine_name, department_id, id]
    );

    res.json(result.rows[0]);
});

app.delete("/machinery/:id", async (req, res) => {
    const { id } = req.params;

    await pool.query(
        "DELETE FROM machinery WHERE machinery_id=$1",
        [id]
    );

    res.send("Deleted");
});


//Machine Dropdown API

app.get("/machine-list", async (req,res)=>{
    const result = await pool.query(
        "SELECT machinery_id, machine_name FROM machinery ORDER BY machine_name"
    );
    res.json(result.rows);
});

//Save Ideal Entry

app.post("/ideal-entry", async (req,res)=>{

    const {
        machine_id, staff_id,
        bobbin_ideal, spindle_ideal, cots_ideal,
        tap_ideal, bobbin_holder_ideal, top_arm_ideal, other
    } = req.body;

    const total =
        bobbin_ideal +
        spindle_ideal +
        cots_ideal +
        tap_ideal +
        bobbin_holder_ideal +
        top_arm_ideal +
        other;

    const result = await pool.query(`
        INSERT INTO machine_ideal_entry(
            machine_id, staff_id,
            bobbin_ideal, spindle_ideal, cots_ideal,
            tap_ideal, bobbin_holder_ideal, top_arm_ideal, other, total
        )
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        RETURNING *
    `,
    [
        machine_id, staff_id,
        bobbin_ideal, spindle_ideal, cots_ideal,
        tap_ideal, bobbin_holder_ideal, top_arm_ideal, other,
        total
    ]);

    res.json(result.rows[0]);
});


//Date Wise Report API

app.get("/report/date", async (req,res)=>{

    const { from, to } = req.query;

    const result = await pool.query(`
        SELECT m.machine_name,
               s.name AS staff_name,
               e.* 
        FROM machine_ideal_entry e
        LEFT JOIN machinery m ON e.machine_id = m.machinery_id
        LEFT JOIN staff s ON e.staff_id = s.id
        WHERE DATE(e.entry_time) BETWEEN $1 AND $2
        ORDER BY e.entry_time DESC
    `,[from,to]);

    res.json(result.rows);
});


//Machine Wise Report API

app.get("/report/machine/:id", async (req,res)=>{

    const { id } = req.params;

    const result = await pool.query(`
        SELECT m.machine_name,
               s.name AS staff_name,
               e.*
        FROM machine_ideal_entry e
        LEFT JOIN machinery m ON e.machine_id = m.machinery_id
        LEFT JOIN staff s ON e.staff_id = s.id
        WHERE e.machine_id=$1
        ORDER BY e.entry_time DESC
    `,[id]);

    res.json(result.rows);
});



// for pie-chart

app.get("/ideal-summary", async (req,res)=>{

    const result = await pool.query(`
        SELECT
        SUM(bobbin_ideal) as bobbin,
        SUM(spindle_ideal) as spindle,
        SUM(cots_ideal) as cots,
        SUM(tap_ideal) as tap,
        SUM(bobbin_holder_ideal) as holder,
        SUM(top_arm_ideal) as top_arm,
        SUM(other) as other
        FROM machine_ideal_entry
    `);

    res.json(result.rows[0]);
});


// date filter with pie chart 

app.get("/ideal-summary", async (req,res)=>{

    const { date } = req.query;

    let query = `
        SELECT
        SUM(bobbin_ideal) as bobbin,
        SUM(spindle_ideal) as spindle,
        SUM(cots_ideal) as cots,
        SUM(tap_ideal) as tap,
        SUM(bobbin_holder_ideal) as holder,
        SUM(top_arm_ideal) as top_arm,
        SUM(other) as other
        FROM machine_ideal_entry
    `;

    let values=[];

    if(date){
        query += " WHERE DATE(entry_time) = $1";
        values.push(date);
    }

    const result=await pool.query(query,values);
    res.json(result.rows[0]);
});


app.listen(3000, () => console.log("Server running on port 3000"));
