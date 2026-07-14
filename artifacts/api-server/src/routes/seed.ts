import { Router } from "express";
import { db, equipmentTable, equipmentLogsTable, equipmentComponentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export const seedRouter = Router();

const SEED_MARKER = "__demo_seed__";

seedRouter.post("/seed", async (_req, res) => {
  try {
    const existing = await db
      .select()
      .from(equipmentTable)
      .where(eq(equipmentTable.notes, SEED_MARKER))
      .limit(1);

    if (existing.length > 0) {
      res.json({ ok: true, message: "Demo data already seeded — nothing changed." });
      return;
    }

    const now = new Date();

    const equipment = await db.insert(equipmentTable).values([
      {
        label: "Mavic 3 Enterprise — Unit A",
        category: "Drone",
        serialNumber: "DJI-M3E-2024-001",
        description: "Primary survey drone. Equipped with thermal + RGB cameras. Max altitude 400 ft.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2024-02-10"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Mavic 3 Enterprise — Unit B",
        category: "Drone",
        serialNumber: "DJI-M3E-2024-002",
        description: "Backup survey drone. Used for bridge deck and tank inspections.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2024-03-15"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Autel EVO II Pro",
        category: "Drone",
        serialNumber: "ATL-EVO-2023-007",
        description: "6K camera drone. Deployed for structural façade work.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2023-08-01"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Rope Access Kit — Team Alpha",
        category: "Rope Access",
        serialNumber: "RA-KIT-ALPHA-001",
        description: "Full kit for 2-person rope access team. Rated to 140 kg per line.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2023-05-20"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Rope Access Kit — Team Bravo",
        category: "Rope Access",
        serialNumber: "RA-KIT-BRAVO-002",
        description: "Backup kit. Kept in service van at all times.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2024-01-08"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Subsea ROV — Falcon 100",
        category: "Underwater",
        serialNumber: "ROV-FALCON-2023-01",
        description: "Shallow-water inspection ROV. Rated to 100 m depth. 4K camera + sonar.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2023-11-01"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Dive Gear Set — Diver 1",
        category: "Underwater",
        serialNumber: "DIV-SET-001",
        description: "Full diver kit: twin-set cylinders, drysuit, BCD, computer. Rated to 40 m.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2024-04-01"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Dive Gear Set — Diver 2",
        category: "Underwater",
        serialNumber: "DIV-SET-002",
        description: "Backup diver kit. Single cylinder, wetsuit (7 mm), BCD, wrist computer.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2024-04-01"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Epoch 650 UT Machine",
        category: "UT Machine",
        serialNumber: "EP650-2023-044",
        description: "Ultrasonic thickness gauge for corrosion mapping on steel structures.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2023-03-12"),
        createdAt: now,
        updatedAt: now,
      },
      {
        label: "Leica DISTO X4 Laser Measurer",
        category: "Laser Measurer",
        serialNumber: "LCA-X4-2024-003",
        description: "Long-range laser measurer. IP65 rated. Used for confined space surveys.",
        notes: SEED_MARKER,
        inServiceDate: new Date("2024-06-01"),
        createdAt: now,
        updatedAt: now,
      },
    ]).returning();

    const byLabel = Object.fromEntries(equipment.map(e => [e.label, e.id]));

    await db.insert(equipmentLogsTable).values([
      {
        equipmentId: byLabel["Mavic 3 Enterprise — Unit A"],
        logType: "flight",
        logDate: new Date("2024-06-18"),
        durationMinutes: 67,
        operatorName: "J. Smith",
        location: "Offshore Platform Bravo — Bridge Deck",
        notes: "Thermal scan of bridge deck. Wind 15 kn, minor drift.",
      },
      {
        equipmentId: byLabel["Mavic 3 Enterprise — Unit A"],
        logType: "flight",
        logDate: new Date("2024-07-02"),
        durationMinutes: 42,
        operatorName: "J. Smith",
        location: "Tank Farm — Site Alpha",
        notes: "Routine tank roof inspection. 4 tanks surveyed.",
      },
      {
        equipmentId: byLabel["Mavic 3 Enterprise — Unit A"],
        logType: "maintenance",
        logDate: new Date("2024-07-10"),
        durationMinutes: 120,
        operatorName: "Tech Team",
        location: "Workshop",
        notes: "Propeller replacement, motors tested. All clear.",
      },
      {
        equipmentId: byLabel["Mavic 3 Enterprise — Unit B"],
        logType: "flight",
        logDate: new Date("2024-05-30"),
        durationMinutes: 55,
        operatorName: "L. Carter",
        location: "Pipeline ROW — Segment 7",
        notes: "Visual inspection of pipeline right-of-way.",
      },
      {
        equipmentId: byLabel["Autel EVO II Pro"],
        logType: "flight",
        logDate: new Date("2024-04-14"),
        durationMinutes: 38,
        operatorName: "J. Smith",
        location: "Harbour Bridge — East Pylon",
        notes: "Façade crack mapping. High-resolution stills captured.",
      },
      {
        equipmentId: byLabel["Autel EVO II Pro"],
        logType: "inspection",
        logDate: new Date("2024-07-01"),
        operatorName: "Tech Team",
        location: "Workshop",
        notes: "Annual pre-season inspection. Lens cleaned, firmware updated.",
      },
      {
        equipmentId: byLabel["Rope Access Kit — Team Alpha"],
        logType: "rope_access",
        logDate: new Date("2024-06-05"),
        durationMinutes: 480,
        operatorName: "M. Torres",
        location: "Refinery Column C-4",
        notes: "Rope access paint inspection. 3-person team. No defects found.",
      },
      {
        equipmentId: byLabel["Rope Access Kit — Team Alpha"],
        logType: "inspection",
        logDate: new Date("2024-06-30"),
        operatorName: "Safety Officer",
        location: "Workshop",
        notes: "6-month harness and rope inspection. All lifelines in date.",
      },
      {
        equipmentId: byLabel["Rope Access Kit — Team Bravo"],
        logType: "rope_access",
        logDate: new Date("2024-07-08"),
        durationMinutes: 360,
        operatorName: "D. Walsh",
        location: "Cooling Tower — Unit 3",
        notes: "Internal cooling tower inspection. Descenders performed well.",
      },
      {
        equipmentId: byLabel["Subsea ROV — Falcon 100"],
        logType: "dive",
        logDate: new Date("2024-05-22"),
        durationMinutes: 150,
        operatorName: "Offshore Ops Team",
        location: "Subsea Wellhead WH-07",
        notes: "Cathodic protection survey. Depth 62 m. Video footage archived.",
      },
      {
        equipmentId: byLabel["Subsea ROV — Falcon 100"],
        logType: "maintenance",
        logDate: new Date("2024-06-15"),
        durationMinutes: 240,
        operatorName: "ROV Tech",
        location: "Quayside Workshop",
        notes: "Thruster seals replaced, tether inspected. O-rings renewed.",
      },
      {
        equipmentId: byLabel["Dive Gear Set — Diver 1"],
        logType: "dive",
        logDate: new Date("2024-06-20"),
        durationMinutes: 45,
        operatorName: "A. Bell",
        location: "Harbour — Berth 4 Piling",
        notes: "Visual inspection of berth piling for biofouling and corrosion.",
      },
      {
        equipmentId: byLabel["Dive Gear Set — Diver 1"],
        logType: "inspection",
        logDate: new Date("2024-07-01"),
        operatorName: "Dive Supervisor",
        location: "Dive Station",
        notes: "Cylinder hydro test valid. Regulator serviced by manufacturer.",
      },
      {
        equipmentId: byLabel["Epoch 650 UT Machine"],
        logType: "inspection",
        logDate: new Date("2024-03-10"),
        operatorName: "NDT Lead",
        location: "Workshop",
        notes: "Annual calibration check. Resolution within spec.",
      },
      {
        equipmentId: byLabel["Epoch 650 UT Machine"],
        logType: "general",
        logDate: new Date("2024-07-05"),
        durationMinutes: 180,
        operatorName: "NDT Lead",
        location: "Storage Tank T-12",
        notes: "Corrosion mapping on tank shell. 140 readings taken.",
      },
    ]);

    await db.insert(equipmentComponentsTable).values([
      {
        parentEquipmentId: byLabel["Mavic 3 Enterprise — Unit A"],
        name: "Battery #1",
        componentType: "battery",
        serialNumber: "DJI-BAT-001A",
        inServiceDate: new Date("2024-02-10"),
      },
      {
        parentEquipmentId: byLabel["Mavic 3 Enterprise — Unit A"],
        name: "Battery #2",
        componentType: "battery",
        serialNumber: "DJI-BAT-002A",
        inServiceDate: new Date("2024-02-10"),
      },
      {
        parentEquipmentId: byLabel["Mavic 3 Enterprise — Unit A"],
        name: "Thermal Camera Module",
        componentType: "camera",
        serialNumber: "DJI-THERM-001",
        inServiceDate: new Date("2024-02-10"),
        notes: "FLIR Zenmuse XT2 — 640×512 thermal.",
      },
      {
        parentEquipmentId: byLabel["Mavic 3 Enterprise — Unit B"],
        name: "Battery #1",
        componentType: "battery",
        serialNumber: "DJI-BAT-001B",
        inServiceDate: new Date("2024-03-15"),
      },
      {
        parentEquipmentId: byLabel["Mavic 3 Enterprise — Unit B"],
        name: "Spare Rotor Set",
        componentType: "rotor",
        serialNumber: "DJI-ROT-B-01",
        inServiceDate: new Date("2024-03-15"),
      },
      {
        parentEquipmentId: byLabel["Rope Access Kit — Team Alpha"],
        name: "Working Line — 60 m",
        componentType: "rope",
        serialNumber: "ROPE-ALPHA-WL-01",
        inServiceDate: new Date("2023-05-20"),
        notes: "10.5 mm kernmantle. MBS 36 kN.",
      },
      {
        parentEquipmentId: byLabel["Rope Access Kit — Team Alpha"],
        name: "Safety Line — 60 m",
        componentType: "rope",
        serialNumber: "ROPE-ALPHA-SL-01",
        inServiceDate: new Date("2023-05-20"),
      },
      {
        parentEquipmentId: byLabel["Rope Access Kit — Team Alpha"],
        name: "Harness — Operator 1",
        componentType: "harness",
        serialNumber: "HARNESS-ALPHA-01",
        inServiceDate: new Date("2023-05-20"),
        notes: "Petzl Avao Bod Fast. Last inspection: 30 Jun 2024.",
      },
      {
        parentEquipmentId: byLabel["Rope Access Kit — Team Alpha"],
        name: "Harness — Operator 2",
        componentType: "harness",
        serialNumber: "HARNESS-ALPHA-02",
        inServiceDate: new Date("2023-05-20"),
      },
      {
        parentEquipmentId: byLabel["Rope Access Kit — Team Alpha"],
        name: "Petzl I'D Descender",
        componentType: "descender",
        serialNumber: "DESC-ALPHA-01",
        inServiceDate: new Date("2023-05-20"),
      },
      {
        parentEquipmentId: byLabel["Subsea ROV — Falcon 100"],
        name: "Main Thruster — Port",
        componentType: "thruster",
        serialNumber: "ROV-THR-PORT-01",
        inServiceDate: new Date("2023-11-01"),
      },
      {
        parentEquipmentId: byLabel["Subsea ROV — Falcon 100"],
        name: "Main Thruster — Starboard",
        componentType: "thruster",
        serialNumber: "ROV-THR-STBD-01",
        inServiceDate: new Date("2023-11-01"),
      },
      {
        parentEquipmentId: byLabel["Subsea ROV — Falcon 100"],
        name: "Tether — 150 m",
        componentType: "umbilical",
        serialNumber: "ROV-TET-150-01",
        inServiceDate: new Date("2023-11-01"),
        notes: "Tritech 150 m neutrally-buoyant tether.",
      },
      {
        parentEquipmentId: byLabel["Subsea ROV — Falcon 100"],
        name: "4K Inspection Camera",
        componentType: "underwater_camera",
        serialNumber: "ROV-CAM-4K-01",
        inServiceDate: new Date("2023-11-01"),
      },
      {
        parentEquipmentId: byLabel["Dive Gear Set — Diver 1"],
        name: "Twin-Set Cylinders",
        componentType: "dive_cylinder",
        serialNumber: "CYL-TWIN-D1-01",
        inServiceDate: new Date("2024-04-01"),
        notes: "12 L × 2. Hydro test due April 2026.",
      },
      {
        parentEquipmentId: byLabel["Dive Gear Set — Diver 1"],
        name: "Poseidon CYKLON Regulator",
        componentType: "regulator",
        serialNumber: "REG-POS-D1-01",
        inServiceDate: new Date("2024-04-01"),
        notes: "Annual service due April 2025.",
      },
      {
        parentEquipmentId: byLabel["Dive Gear Set — Diver 1"],
        name: "Drysuit — Diver 1",
        componentType: "wetsuit",
        serialNumber: "DSUIT-D1-01",
        inServiceDate: new Date("2024-04-01"),
      },
      {
        parentEquipmentId: byLabel["Dive Gear Set — Diver 1"],
        name: "Shearwater Predator Computer",
        componentType: "depth_gauge",
        serialNumber: "COMP-SW-D1-01",
        inServiceDate: new Date("2024-04-01"),
      },
      {
        parentEquipmentId: byLabel["Epoch 650 UT Machine"],
        name: "5 MHz Dual-Element Probe",
        componentType: "probe",
        serialNumber: "PROBE-5MHZ-01",
        inServiceDate: new Date("2023-03-12"),
        notes: "For steel thickness 2–200 mm.",
      },
      {
        parentEquipmentId: byLabel["Epoch 650 UT Machine"],
        name: "Calibration Block Set",
        componentType: "calibration_block",
        serialNumber: "CAL-BLOCK-01",
        inServiceDate: new Date("2023-03-12"),
      },
    ]);

    res.json({
      ok: true,
      message: `Seeded ${equipment.length} equipment records with logs and components.`,
      equipment: equipment.map(e => ({ id: e.id, label: e.label, category: e.category })),
    });
  } catch (err) {
    console.error("Seed error:", err);
    res.status(500).json({ error: "Seed failed", detail: String(err) });
  }
});

seedRouter.delete("/seed", async (_req, res) => {
  try {
    const deleted = await db
      .delete(equipmentTable)
      .where(eq(equipmentTable.notes, SEED_MARKER))
      .returning({ id: equipmentTable.id, label: equipmentTable.label });
    res.json({ ok: true, deleted: deleted.length, records: deleted });
  } catch (err) {
    res.status(500).json({ error: "Failed to remove seed data", detail: String(err) });
  }
});
