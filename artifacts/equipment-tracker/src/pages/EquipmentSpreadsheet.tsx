import { useState, useCallback, useRef, useMemo } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
} from "@tanstack/react-table";
import * as XLSX from "xlsx";
import { useGetTiles, useListEquipment, useUpdateEquipment } from "@workspace/api-client-react";
import type { Equipment } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { ArrowUpDown, ArrowUp, ArrowDown, Download, FileSpreadsheet, Search, X, ExternalLink, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { EQUIPMENT_CATEGORIES } from "@/lib/categories";

type Row = Equipment & {
  isUnlinkedTile?: boolean;
};

const CATEGORY_COLOURS: Record<string, string> = {
  Drone: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  "Rope Access": "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Underwater: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  Boat: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
  "UT Machine": "bg-violet-500/10 text-violet-400 border-violet-500/20",
  "Laser Measurer": "bg-green-500/10 text-green-400 border-green-500/20",
  Other: "bg-muted text-muted-foreground border-border",
};

// ---------- Inline editable cell ----------
function EditableCell({
  value: initialValue,
  rowId,
  column,
  onSave,
  type = "text",
  editable = true,
}: {
  value: string | null | undefined;
  rowId: number;
  column: string;
  onSave: (id: number, col: string, val: string) => Promise<void>;
  type?: "text" | "date" | "select";
  editable?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(initialValue ?? "");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const start = () => {
    setVal(initialValue ?? "");
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const cancel = () => { setEditing(false); setVal(initialValue ?? ""); };

  const save = async () => {
    setSaving(true);
    await onSave(rowId, column, val);
    setSaving(false);
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type={type === "date" ? "date" : "text"}
        value={type === "date" ? val.slice(0, 10) : val}
        onChange={e => setVal(e.target.value)}
        onBlur={save}
        onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") cancel(); }}
        disabled={saving}
        className="w-full bg-primary/10 border border-primary/40 rounded-none px-1.5 py-0.5 font-mono text-xs text-foreground outline-none focus:border-primary"
      />
    );
  }

  if (!editable) {
    return (
      <div className="px-1.5 py-0.5 -mx-1.5 min-h-[24px]">
        <span className={cn("font-mono text-xs truncate", !initialValue && "text-muted-foreground/50 italic")}>
          {type === "date" && initialValue
            ? new Date(initialValue).toLocaleDateString()
            : (initialValue || "—")}
        </span>
      </div>
    );
  }

  return (
    <div
      className="group flex items-center gap-1 cursor-pointer hover:bg-primary/5 px-1.5 py-0.5 -mx-1.5 rounded-sm min-h-[24px]"
      onClick={start}
      title="Click to edit"
    >
      <span className={cn("font-mono text-xs truncate", !initialValue && "text-muted-foreground/50 italic")}>
        {type === "date" && initialValue
          ? new Date(initialValue).toLocaleDateString()
          : (initialValue || "—")}
      </span>
    </div>
  );
}

// ---------- Editable category cell ----------
function EditableCategoryCell({
  value,
  rowId,
  onSave,
  editable = true,
}: {
  value: string;
  rowId: number;
  onSave: (id: number, col: string, val: string) => Promise<void>;
  editable?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value);
  const [saving, setSaving] = useState(false);

  const save = async (newVal: string) => {
    setSaving(true);
    await onSave(rowId, "category", newVal);
    setSaving(false);
    setEditing(false);
    setVal(newVal);
  };

  if (editing) {
    return (
      <Select value={val} onValueChange={v => { setVal(v); save(v); }}>
        <SelectTrigger className="h-6 font-mono text-xs rounded-none border-primary/40 bg-primary/10 w-32" disabled={saving}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="rounded-none font-mono">
          {EQUIPMENT_CATEGORIES.map(c => (
            <SelectItem key={c} value={c} className="font-mono text-xs">{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (!editable) {
    return (
      <Badge className={cn("font-mono text-xs rounded-none", CATEGORY_COLOURS[value] ?? CATEGORY_COLOURS.Other)}>
        {value}
      </Badge>
    );
  }

  return (
    <Badge
      className={cn("font-mono text-xs rounded-none cursor-pointer hover:opacity-80", CATEGORY_COLOURS[value] ?? CATEGORY_COLOURS.Other)}
      onClick={() => setEditing(true)}
      title="Click to edit"
    >
      {value}
    </Badge>
  );
}

// ---------- Main component ----------
export default function EquipmentSpreadsheet() {
  const { data: equipment = [], isLoading: equipmentLoading } = useListEquipment();
  const {
    data: tiles = [],
    isLoading: tilesLoading,
    isError: tilesError,
  } = useGetTiles();
  const updateEquipment = useUpdateEquipment();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const registryRows = useMemo<Row[]>(() => {
    const visibleTileUuids = new Set(tiles.map((tile) => tile.uuid));
    const visibleEquipment = equipment.filter(
      (item) => !item.tileUuid || visibleTileUuids.has(item.tileUuid),
    );
    const linkedTileUuids = new Set(
      visibleEquipment.map((item) => item.tileUuid).filter((uuid): uuid is string => Boolean(uuid)),
    );
    const unlinkedTileRows: Row[] = tiles
      .filter((tile) => !tile.equipment && !linkedTileUuids.has(tile.uuid))
      .map((tile, index) => ({
        id: -(index + 1),
        tileUuid: tile.uuid,
        qrToken: "",
        label: tile.name,
        category: "Uncategorized",
        description: `Unlinked ${tile.kind || "Tile"} tracker`,
        serialNumber: null,
        notes: null,
        inServiceDate: null,
        outOfServiceDate: null,
        createdAt: "",
        updatedAt: "",
        isUnlinkedTile: true,
      }));

    return [...visibleEquipment, ...unlinkedTileRows];
  }, [equipment, tiles]);

  const filteredData = useMemo(
    () => categoryFilter === "all"
      ? registryRows
      : registryRows.filter((item) => item.category === categoryFilter),
    [registryRows, categoryFilter]
  );

  const isLoading = equipmentLoading || tilesLoading;

  const handleSave = useCallback(async (id: number, col: string, rawVal: string) => {
    const val: Record<string, unknown> = {};
    if (col === "inServiceDate" || col === "outOfServiceDate") {
      val[col] = rawVal ? new Date(rawVal).toISOString() : null;
    } else {
      val[col] = rawVal || null;
    }
    try {
      await updateEquipment.mutateAsync({ id, data: val as any });
      queryClient.invalidateQueries({ queryKey: ["/api/equipment"] });
      toast({ title: "Saved" });
    } catch {
      toast({ title: "Save failed", variant: "destructive" });
    }
  }, [updateEquipment, queryClient, toast]);

  const columns: ColumnDef<Row>[] = [
    {
      id: "label",
      accessorKey: "label",
      header: "Name / Label",
      size: 200,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5 min-w-0">
          <EditableCell
            value={row.original.label}
            rowId={row.original.id}
            column="label"
            onSave={handleSave}
            editable={!row.original.isUnlinkedTile}
          />
          {row.original.isUnlinkedTile ? (
            <Badge variant="outline" className="rounded-none border-yellow-500/30 font-mono text-[10px] text-yellow-400">
              Unlinked Tile
            </Badge>
          ) : (
            <Link href={`/equipment/${row.original.id}`}>
              <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary flex-shrink-0" />
            </Link>
          )}
        </div>
      ),
    },
    {
      id: "category",
      accessorKey: "category",
      header: "Category",
      size: 140,
      cell: ({ row }) => (
        <EditableCategoryCell
          value={row.original.category}
          rowId={row.original.id}
          onSave={handleSave}
          editable={!row.original.isUnlinkedTile}
        />
      ),
    },
    {
      id: "serialNumber",
      accessorKey: "serialNumber",
      header: "Serial #",
      size: 150,
      cell: ({ row }) => (
        <EditableCell value={row.original.serialNumber} rowId={row.original.id} column="serialNumber" onSave={handleSave} editable={!row.original.isUnlinkedTile} />
      ),
    },
    {
      id: "description",
      accessorKey: "description",
      header: "Description",
      size: 240,
      cell: ({ row }) => (
        <EditableCell value={row.original.description} rowId={row.original.id} column="description" onSave={handleSave} editable={!row.original.isUnlinkedTile} />
      ),
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: "Notes",
      size: 200,
      cell: ({ row }) => (
        <EditableCell value={row.original.notes} rowId={row.original.id} column="notes" onSave={handleSave} editable={!row.original.isUnlinkedTile} />
      ),
    },
    {
      id: "inServiceDate",
      accessorKey: "inServiceDate",
      header: "In Service",
      size: 120,
      cell: ({ row }) => (
        <EditableCell value={row.original.inServiceDate ?? ""} rowId={row.original.id} column="inServiceDate" onSave={handleSave} type="date" editable={!row.original.isUnlinkedTile} />
      ),
    },
    {
      id: "outOfServiceDate",
      accessorKey: "outOfServiceDate",
      header: "Out of Service",
      size: 130,
      cell: ({ row }) => (
        <EditableCell value={row.original.outOfServiceDate ?? ""} rowId={row.original.id} column="outOfServiceDate" onSave={handleSave} type="date" editable={!row.original.isUnlinkedTile} />
      ),
    },
    {
      id: "tileUuid",
      accessorKey: "tileUuid",
      header: "Tile UUID",
      size: 160,
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground truncate">{row.original.tileUuid ?? "—"}</span>
      ),
    },
    {
      id: "rfidTag",
      accessorKey: "rfidTag",
      header: "RFID Tag",
      size: 130,
      cell: ({ row }) => (
        <EditableCell value={row.original.rfidTag} rowId={row.original.id} column="rfidTag" onSave={handleSave} editable={!row.original.isUnlinkedTile} />
      ),
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: "Created",
      size: 110,
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.original.createdAt ? new Date(row.original.createdAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
  ];

  const table = useReactTable({
    data: filteredData,
    columns,
    getRowId: (row) => row.isUnlinkedTile ? `tile-${row.tileUuid}` : `equipment-${row.id}`,
    state: { sorting, columnFilters, globalFilter },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  // --- Export helpers ---
  function exportCSV() {
    const rows = table.getFilteredRowModel().rows.map(r => r.original);
    const headers = ["ID", "Name", "Category", "Serial #", "Description", "Notes", "In Service", "Out of Service", "Tile UUID", "RFID Tag", "Created"];
    const lines = [
      headers.join(","),
      ...rows.map(e => [
        e.isUnlinkedTile ? "" : e.id,
        `"${(e.label ?? "").replace(/"/g, '""')}"`,
        `"${(e.category ?? "").replace(/"/g, '""')}"`,
        `"${(e.serialNumber ?? "").replace(/"/g, '""')}"`,
        `"${(e.description ?? "").replace(/"/g, '""')}"`,
        `"${(e.notes ?? "").replace(/"/g, '""')}"`,
        e.inServiceDate ? new Date(e.inServiceDate).toLocaleDateString() : "",
        e.outOfServiceDate ? new Date(e.outOfServiceDate).toLocaleDateString() : "",
        e.tileUuid ?? "",
        e.rfidTag ?? "",
        e.createdAt ? new Date(e.createdAt).toLocaleDateString() : "",
      ].join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "fieldtrack-equipment.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  function exportXLSX() {
    const rows = table.getFilteredRowModel().rows.map(r => ({
      ID: r.original.isUnlinkedTile ? "" : r.original.id,
      "Name / Label": r.original.label,
      Category: r.original.category,
      "Serial #": r.original.serialNumber ?? "",
      Description: r.original.description ?? "",
      Notes: r.original.notes ?? "",
      "In Service": r.original.inServiceDate ? new Date(r.original.inServiceDate).toLocaleDateString() : "",
      "Out of Service": r.original.outOfServiceDate ? new Date(r.original.outOfServiceDate).toLocaleDateString() : "",
      "Tile UUID": r.original.tileUuid ?? "",
      "RFID Tag": r.original.rfidTag ?? "",
      Created: r.original.createdAt ? new Date(r.original.createdAt).toLocaleDateString() : "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Equipment");
    XLSX.writeFile(wb, "fieldtrack-equipment.xlsx");
  }

  const SortIcon = ({ col }: { col: string }) => {
    const column = table.getColumn(col);
    if (!column?.getIsSorted()) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return column.getIsSorted() === "asc"
      ? <ArrowUp className="h-3 w-3 text-primary" />
      : <ArrowDown className="h-3 w-3 text-primary" />;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="border-b border-border bg-card px-4 py-3 flex flex-wrap items-center gap-3 flex-shrink-0">
        <div className="flex items-center gap-2 mr-2">
          <Table2 className="h-4 w-4 text-primary" />
          <span className="font-mono text-sm uppercase tracking-wider font-bold text-foreground">Equipment Spreadsheet</span>
        </div>

        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            value={globalFilter}
            onChange={e => setGlobalFilter(e.target.value)}
            placeholder="Search all fields…"
            className="pl-8 h-8 font-mono text-xs rounded-none bg-background border-border"
          />
          {globalFilter && (
            <button className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setGlobalFilter("")}>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-8 w-40 font-mono text-xs rounded-none bg-background border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-none font-mono">
            <SelectItem value="all" className="font-mono text-xs">All categories</SelectItem>
            {EQUIPMENT_CATEGORIES.map(c => (
              <SelectItem key={c} value={c} className="font-mono text-xs">{c}</SelectItem>
            ))}
            <SelectItem value="Uncategorized" className="font-mono text-xs">Uncategorized</SelectItem>
          </SelectContent>
        </Select>

        <span className="font-mono text-xs text-muted-foreground ml-auto">
          {table.getFilteredRowModel().rows.length} of {registryRows.length} items
        </span>

        <Button variant="outline" size="sm" onClick={exportCSV} className="font-mono text-xs uppercase rounded-none gap-1.5 h-8 border-border">
          <Download className="h-3.5 w-3.5" /> CSV
        </Button>
        <Button variant="outline" size="sm" onClick={exportXLSX} className="font-mono text-xs uppercase rounded-none gap-1.5 h-8 border-border text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10">
          <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
        </Button>
      </div>

      {/* Tip */}
      <div className="px-4 py-1.5 bg-primary/5 border-b border-border flex-shrink-0">
        <p className="font-mono text-xs text-muted-foreground">
          Equipment records are editable inline. Unlinked Tile rows are read-only until registered. Click column headers to sort.
        </p>
      </div>

      {tilesError && (
        <div className="border-b border-yellow-500/30 bg-yellow-500/5 px-4 py-2 font-mono text-xs text-yellow-400">
          Live Tile items could not be loaded. Saved equipment records are still shown.
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground font-mono text-xs">Loading…</div>
        ) : (
          <table className="w-full border-collapse text-sm min-w-[1200px]">
            <thead className="sticky top-0 z-10 bg-card border-b border-border">
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map(header => (
                    <th
                      key={header.id}
                      className="text-left px-3 py-2 font-mono text-xs uppercase tracking-wider text-muted-foreground border-r border-border last:border-r-0 whitespace-nowrap select-none"
                      style={{ width: header.getSize(), minWidth: header.getSize() }}
                    >
                      {header.column.getCanSort() ? (
                        <button
                          className="flex items-center gap-1.5 hover:text-foreground transition-colors"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <SortIcon col={header.column.id} />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row, i) => (
                <tr
                  key={row.id}
                  className={cn(
                    "border-b border-border hover:bg-primary/3 transition-colors",
                    i % 2 === 0 ? "bg-background" : "bg-card/40"
                  )}
                >
                  {row.getVisibleCells().map(cell => (
                    <td
                      key={cell.id}
                      className="px-3 py-1.5 border-r border-border/50 last:border-r-0 align-middle overflow-hidden"
                      style={{ maxWidth: cell.column.getSize() }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
              {table.getRowModel().rows.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="py-12 text-center font-mono text-xs text-muted-foreground">
                    No records match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
