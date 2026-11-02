import React, { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";

interface UstalenieProgress {
  current: number;
  target: number;
  percent: number;
}

interface AssignedUser {
  userId: string;
  name: string | null;
  oper_kod: string | null;
}

interface Ustalenie {
  id: number;
  nazwa: string;
  okres_od: string;
  okres_do: string;
  grupa_kod: string | null;
  grupa_nazwa: string | null;
  towar_kod: string | null;
  target_typ: "suma" | "ilosc";
  target_wartosc: number;
  umowa_id: number | null;
  status: "active" | "inactive";
  created_at: string;
  updated_at: string;
  oper_kod: string;
  user_id?: string | null;
  creator_name: string;
  assigned_users: AssignedUser[];
  split_id?: string;
  display_user?: AssignedUser | null;
  progress: UstalenieProgress;
  umowa: {
    id: number;
    fir_kod: string;
    od: string;
    do: string;
    creator_name: string;
  } | null;
}

interface ProductGroup {
  GRUPA_KOD: string;
  GRUPA_NAZ: string;
  PARENT_KOD: string;
}

// interface Umowa {
//   id: number;
//   fir_kod: string;
//   od: string;
//   do: string;
//   kto_stworzyl?: string;
//   type_dict?: { display_name: string };
//   creator?: { name: string; userId: string; oper_kod?: string };
// }

interface Operator {
  userId: string;
  name: string;
  oper_kod: string;
}

interface UstaleniaInfoProps {
  isSuperAdmin?: boolean;
}

export const UstaleniaInfo: React.FC<UstaleniaInfoProps> = ({ isSuperAdmin = false }) => {
  const [ustalenia, setUstalenia] = useState<Ustalenie[]>([]);
  const [loading, setLoading] = useState(false);
  const [productGroups, setProductGroups] = useState<ProductGroup[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);

  // Search/Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

interface MultiSelectDropdownProps {
  label: string;
  options: { value: string; label: string; sublabel?: string }[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  showSelectAll?: boolean;
}

const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({
  label,
  options,
  selectedValues,
  onChange,
  placeholder = "Select...",
  showSelectAll = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const clickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", clickOutside);
    return () => document.removeEventListener("mousedown", clickOutside);
  }, []);

  const filteredOptions = options.filter(opt =>
    opt.label.toLowerCase().includes(search.toLowerCase()) ||
    opt.value.toLowerCase().includes(search.toLowerCase()) ||
    (opt.sublabel && opt.sublabel.toLowerCase().includes(search.toLowerCase()))
  );

  const toggleValue = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter(v => v !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  return (
    <div className={`flex flex-col gap-2 relative w-full ${isOpen ? 'z-160' : 'z-10'}`} ref={dropdownRef}>
      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
        {label}
      </label>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full min-h-10.5 p-2 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus-within:bg-white focus-within:outline-none focus-within:shadow-md focus-within:border-emerald-400 outline-none transition-all cursor-pointer flex flex-wrap gap-1.5 items-center justify-between text-sm"
      >
        <div className="flex flex-wrap gap-1.5 items-center flex-1 max-w-[90%]">
          {selectedValues.length === 0 ? (
            <span className="text-gray-400 font-medium pl-1">{placeholder}</span>
          ) : (
            selectedValues.map(val => {
              const opt = options.find(o => o.value === val);
              return (
                <span
                  key={val}
                  className="px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 shadow-xs"
                >
                  {opt ? opt.label : val}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(selectedValues.filter(v => v !== val));
                    }}
                    className="hover:text-emerald-955 font-semibold"
                  >
                    ×
                  </button>
                </span>
              );
            })
          )}
        </div>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform duration-200 shrink-0 mr-1 ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 w-full bg-white border border-gray-200 rounded-lg shadow-sm mt-1 z-150 overflow-hidden max-h-87.5 flex flex-col animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="p-2 border-b border-gray-100 bg-gray-50/50 sticky top-0 z-10 flex flex-col gap-2">
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              placeholder="Search..."
              className="w-full p-2 border border-gray-200 rounded-md text-xs outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/20 bg-white"
            />
            {showSelectAll && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(options.map(o => o.value));
                  }}
                  className="flex-1 py-1 text-[10px] font-bold bg-white border border-gray-200 rounded shadow-sm text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-all cursor-pointer"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange([]);
                  }}
                  className="flex-1 py-1 text-[10px] font-bold bg-white border border-gray-200 rounded shadow-sm text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-all cursor-pointer"
                >
                  Deselect all
                </button>
              </div>
            )}
          </div>
          <div className="overflow-y-auto flex-1 p-1 max-h-62.5">
            {filteredOptions.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400">No results</div>
            ) : (
              filteredOptions.map(opt => {
                const isChecked = selectedValues.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleValue(opt.value);
                    }}
                    className={`flex items-center gap-2 px-3 py-2 text-xs rounded-md cursor-pointer hover:bg-emerald-50/50 transition-all ${isChecked ? "bg-emerald-50/30 text-emerald-800 font-bold" : "text-gray-700"}`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}} // handled by parent div
                      className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                    />
                    <div className="flex-1 truncate">
                      <span>{opt.label}</span>
                      {opt.sublabel && (
                        <span className="text-[10px] text-gray-400 ml-1.5 font-normal">
                          ({opt.sublabel})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Form State
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [formNazwa, setFormNazwa] = useState("");
  const [formOkresOd, setFormOkresOd] = useState("");
  const [formOkresDo, setFormOkresDo] = useState("");
  const [formItemType, setFormItemType] = useState<"grupa" | "towar">("grupa");
  const [formGrupaKody, setFormGrupaKody] = useState<string[]>([]);
  const [formTowarKody, setFormTowarKody] = useState<string[]>([]);
  const [prodInput, setProdInput] = useState("");
  const [formTargetTyp, setFormTargetTyp] = useState<"suma" | "ilosc">("suma");
  const [formTargetWartosc, setFormTargetWartosc] = useState("");
  const [formOperKody, setFormOperKody] = useState<string[]>([]);
  const [formStatus, setFormStatus] = useState<"active" | "inactive">("active");

  const [isSubmitLoading, setIsSubmitLoading] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  // Fetch Arrangements
  const fetchUstalenia = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ustalenia", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setUstalenia(data);
      } else {
        toast.error("Unable to load sales targets");
      }
    } catch {
      toast.error("Unable to connect to server");
    } finally {
      setLoading(false);
    }
  };

  // Fetch Product Groups
  const fetchProductGroups = async () => {
    try {
      const res = await fetch("/api/groupList", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        const sortedData = data.sort((a: ProductGroup, b: ProductGroup) => 
          a.GRUPA_KOD.trim().localeCompare(b.GRUPA_KOD.trim())
        );
        setProductGroups(sortedData);
      }
    } catch (err) {
      console.error("Error fetching product groups:", err);
    }
  };

  // Fetch Operators (all users with oper_kod)
  const fetchOperators = async () => {
    try {
      const res = await fetch("/api/users", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          const ops = data.users.filter((u: Operator) => u.oper_kod);
          const sortedOps = ops.sort((a: Operator, b: Operator) => 
            a.oper_kod.trim().localeCompare(b.oper_kod.trim())
          );
          setOperators(sortedOps);
        }
      }
    } catch (err) {
      console.error("Error fetching operators:", err);
    }
  };

  useEffect(() => {
    fetchUstalenia();
    fetchProductGroups();
    fetchOperators();
  }, []);

  const resetForm = () => {
    setFormNazwa("");
    setFormOkresOd("");
    setFormOkresDo("");
    setFormItemType("grupa");
    setFormGrupaKody([]);
    setFormTowarKody([]);
    setProdInput("");
    setFormTargetTyp("suma");
    setFormTargetWartosc("");
    setFormOperKody([]);
    setFormStatus("active");
    setIsEditMode(false);
    setEditingId(null);
  };

  const handleEdit = (item: Ustalenie) => {
    setIsEditMode(true);
    setEditingId(item.id);
    setFormNazwa(item.nazwa);
    setFormOkresOd(item.okres_od.split("T")[0]);
    setFormOkresDo(item.okres_do.split("T")[0]);
    if (item.grupa_kod) {
      setFormItemType("grupa");
      setFormGrupaKody(item.grupa_kod.split(",").map(s => s.trim()).filter(Boolean));
      setFormTowarKody([]);
    } else {
      setFormItemType("towar");
      setFormTowarKody(item.towar_kod ? item.towar_kod.split(",").map(s => s.trim()).filter(Boolean) : []);
      setFormGrupaKody([]);
    }
    setFormTargetTyp(item.target_typ);
    setFormTargetWartosc(item.target_wartosc.toString());

    // Load operator selections from user_id (new records) or fallback from oper_kod (legacy)
    const rawUserIds = item.user_id
      ? item.user_id.split(",").map(s => s.trim()).filter(Boolean)
      : [];

    if (rawUserIds.length > 0) {
      // New records: user_id has plain userIds — convert to U_ format for the form
      setFormOperKody(rawUserIds.map(uid => "U_" + uid));
    } else {
      // Legacy: try to match oper_kod back to a user
      const savedOperKods = item.oper_kod ? item.oper_kod.split(",").map(s => s.trim()).filter(Boolean) : [];
      const mappedUserIds = savedOperKods.map(code => {
        if (code.startsWith("U_")) return code;
        const op = operators.find(o => o.oper_kod.split(",")[0].trim() === code || o.oper_kod.split(",").map(x => x.trim()).includes(code));
        return op ? "U_" + op.userId.toString() : code;
      });
      setFormOperKody(mappedUserIds);
    }

    setFormStatus(item.status);

    // Scroll to form smoothly
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDelete = async (id: number, userId?: string) => {
    if (!confirm("Are you sure you want to delete this sales target?")) return;
    try {
      const url = userId ? `/api/ustalenia/${id}?userId=${userId}` : `/api/ustalenia/${id}`;
      const res = await fetch(url, {
        method: "DELETE",
        credentials: "include"
      });
      if (res.ok) {
        toast.success("Sales target deleted");
        fetchUstalenia();
      } else {
        toast.error("Unable to delete sales target");
      }
    } catch {
      toast.error("Unable to connect to server");
    }
  };

  const validateProductGroup = (code: string) => {
    const trimmed = code.trim();
    const matched = productGroups
      .map(g => g.GRUPA_KOD.trim())
      .filter(grp => trimmed.startsWith(grp))
      .sort((a, b) => b.length - a.length)[0];
    if (matched) {
      const pg = productGroups.find(g => g.GRUPA_KOD.trim() === matched);
      return { isValid: true, groupCode: matched, groupName: pg?.GRUPA_NAZ };
    }
    return { isValid: false };
  };

  const handleAddProduct = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = prodInput.trim().toUpperCase();
      if (val && !formTowarKody.includes(val)) {
        setFormTowarKody([...formTowarKody, val]);
        setProdInput("");
      }
    }
  };

  const handleBlurProduct = () => {
    const val = prodInput.trim().toUpperCase();
    if (val && !formTowarKody.includes(val)) {
      setFormTowarKody([...formTowarKody, val]);
      setProdInput("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formNazwa || !formOkresOd || !formOkresDo || !formTargetWartosc || formOperKody.length === 0) {
      toast.error("Complete the required fields");
      return;
    }

    if (formItemType === "grupa" && formGrupaKody.length === 0) {
      toast.error("Select a product category");
      return;
    }
    if (formItemType === "towar" && formTowarKody.length === 0) {
      toast.error("Enter product code");
      return;
    }

    if (formItemType === "towar") {
      const invalidProducts = formTowarKody.filter(code => !validateProductGroup(code).isValid);
      if (invalidProducts.length > 0) {
        toast.error(`Invalid product codes (no product category): ${invalidProducts.join(", ")}`);
        return;
      }
    }

    setIsSubmitLoading(true);
    try {
      // Resolve U_userId → full oper_kod list so DB stores all user's codes
      const resolvedOperKody = formOperKody.map(val => {
        if (val.startsWith("U_")) {
          const uid = val.replace("U_", "");
          const op = operators.find(o => o.userId.toString() === uid);
          if (op) {
            return op.oper_kod; // Keep all codes (e.g. "K7, K2")
          }
        }
        return val;
      });
      const uniqueOperKody = [...new Set(resolvedOperKody)].filter(Boolean);

      // Collect raw userIds for the user_id tracking column
      const rawUserIds = formOperKody
        .filter(val => val.startsWith("U_"))
        .map(val => val.replace("U_", ""));

      const body = {
        nazwa: formNazwa,
        okres_od: formOkresOd,
        okres_do: formOkresDo,
        grupa_kod: formItemType === "grupa" ? formGrupaKody.join(", ") : null,
        towar_kod: formItemType === "towar" ? formTowarKody.join(", ") : null,
        target_typ: formTargetTyp,
        target_wartosc: parseFloat(formTargetWartosc),
        umowa_id: null,
        status: formStatus,
        oper_kod: uniqueOperKody.join(", "),
        user_id: rawUserIds.join(", ")
      };

      const url = isEditMode ? `/api/ustalenia/${editingId}` : "/api/ustalenia";
      const method = isEditMode ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include"
      });

      if (res.ok) {
        toast.success(isEditMode ? "Sales target updated" : "Sales target created");
        resetForm();
        fetchUstalenia();
      } else {
        const err = await res.json();
        toast.error(err.error || "Unable to save");
      }
    } catch {
      toast.error("Unable to connect to server");
    } finally {
      setIsSubmitLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  };

  // Resolve user_id or legacy oper_kod -> display operator name(s)
  const getOperatorDisplayName = (item: Ustalenie): string => {
    if (item.user_id) {
      const ids = item.user_id.split(",").map(c => c.trim()).filter(Boolean);
      const names = ids.map(id => {
        const op = operators.find(o => o.userId.toString() === id);
        return op ? op.name : `ID: ${id}`;
      }).filter(Boolean);
      if (names.length > 0) return names.join(", ");
    }
    if (item.oper_kod) {
      const codes = item.oper_kod.split(",").map(c => c.trim()).filter(Boolean);
      const names = codes.map(c => {
        if (c.startsWith("U_")) {
          const uid = c.replace("U_", "");
          return operators.find(o => o.userId.toString() === uid)?.name || null;
        }
        return operators.find(o => o.oper_kod.split(",")[0].trim() === c || o.oper_kod.split(",").map(x => x.trim()).includes(c))?.name || c;
      }).filter(Boolean);
      return names.join(", ");
    }
    return "Unknown";
  };

  const filteredUstalenia = ustalenia.filter((item) => {
    const displayName = getOperatorDisplayName(item);

    const matchesSearch =
      item.nazwa.toLowerCase().includes(searchTerm.toLowerCase()) ||
      displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.grupa_nazwa || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.towar_kod || "").toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter ? item.status === statusFilter : true;

    return matchesSearch && matchesStatus;
  });

  return (
    <section className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Sales targets</h2>
          <p className="text-sm text-gray-600 mt-1">
            Team sales targets and settlement progress
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-xl text-xs font-bold border border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm">
          Visible targets: {filteredUstalenia.length} / {ustalenia.length}
        </span>
      </div>

      {/* Form (only for Admin) */}
      {isSuperAdmin && (
        <div ref={formRef} className="bg-white rounded-xl border border-gray-300 shadow-md mb-8 relative z-20">
          <div
            className={`px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wide border-b border-gray-200 rounded-t-xl ${
              isEditMode ? "bg-orange-500 text-white" : "bg-violet-50 from-gray-50 to-gray-100 text-gray-700"
            }`}
          >
            {isEditMode ? "Edit sales target" : "New sales target"}
          </div>
          <div className="p-6">
            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Nazwa */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                    Target name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formNazwa}
                    onChange={(e) => setFormNazwa(e.target.value)}
                    placeholder="e.g. June filter sales"
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-emerald-400 outline-none transition-all placeholder:text-gray-400 text-sm"
                  />
                </div>

                {/* Dates */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                    Start date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formOkresOd}
                    onChange={(e) => setFormOkresOd(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-emerald-400 outline-none transition-all text-sm font-medium text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                    End date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formOkresDo}
                    onChange={(e) => setFormOkresDo(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-emerald-400 outline-none transition-all text-sm font-medium text-gray-700"
                  />
                </div>

                {/* Selection type toggle (Grupa / Towar) */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                    Product range *
                  </label>
                  <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                    <button
                      type="button"
                      onClick={() => setFormItemType("grupa")}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${
                        formItemType === "grupa"
                          ? "bg-white text-emerald-700 shadow-xs"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      Product category
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormItemType("towar")}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${
                        formItemType === "towar"
                          ? "bg-white text-emerald-700 shadow-xs"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      Specific product
                    </button>
                  </div>
                </div>

                {/* Group Selector / Product input */}
                {formItemType === "grupa" ? (
                  <MultiSelectDropdown
                    label="Select a product category *"
                    placeholder="Select categories..."
                    selectedValues={formGrupaKody}
                    onChange={setFormGrupaKody}
                    options={productGroups.map((g) => ({
                      value: g.GRUPA_KOD.trim(),
                      label: g.GRUPA_KOD.trim(),
                      sublabel: g.GRUPA_NAZ
                    }))}
                  />
                ) : (
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                      Product codes * (press Enter or comma to add)
                    </label>
                    <div className="w-full border border-gray-300 rounded-lg p-1 bg-violet-50 from-white to-gray-50 focus-within:bg-white focus-within:outline-none focus-within:shadow-md focus-within:border-emerald-400 transition-all flex flex-col gap-2">
                      <input
                        type="text"
                        value={prodInput}
                        onChange={(e) => setProdInput(e.target.value)}
                        onKeyDown={handleAddProduct}
                        onBlur={handleBlurProduct}
                        placeholder={formTowarKody.length === 0 ? "Enter a code and press Enter..." : "Add another..."}
                        className="w-full px-2.5 py-1.5 outline-none bg-transparent placeholder:text-gray-400 text-sm font-semibold"
                      />
                    </div>
                    {formTowarKody.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-1 p-1 bg-gray-50 rounded-lg border border-gray-200/60 max-h-40 overflow-y-auto">
                        {formTowarKody.map((code, index) => {
                          const validation = validateProductGroup(code);
                          return (
                            <span
                              key={index}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 shadow-xs transition-all ${
                                validation.isValid
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                  : "bg-red-50 text-red-700 border-red-300 animate-pulse"
                              }`}
                              title={validation.isValid ? `Category: ${validation.groupName} (${validation.groupCode})` : "Unknown product category"}
                            >
                              <span>{code}</span>
                              {validation.isValid ? (
                                <span className="text-[10px] text-emerald-500 font-semibold truncate max-w-30">
                                  ({validation.groupName})
                                </span>
                              ) : (
                                <span className="text-[10px] text-red-500 font-semibold">
                                  (no category)
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setFormTowarKody(formTowarKody.filter((_, i) => i !== index))}
                                className="hover:scale-110 font-bold transition-all text-gray-400 hover:text-gray-700"
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Target Type & Value */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                    Target type *
                  </label>
                  <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                    <button
                      type="button"
                      onClick={() => setFormTargetTyp("suma")}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${
                        formTargetTyp === "suma"
                          ? "bg-white text-emerald-700 shadow-xs"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      Amount (total USD)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormTargetTyp("ilosc")}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${
                        formTargetTyp === "ilosc"
                          ? "bg-white text-emerald-700 shadow-xs"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      Quantity (periods)
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                    Target ({formTargetTyp === "suma" ? "USD net" : "number of days"}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formTargetWartosc}
                    onChange={(e) => setFormTargetWartosc(e.target.value)}
                    placeholder={formTargetTyp === "suma" ? "e.g. 15000" : "e.g. 10"}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-emerald-400 outline-none transition-all placeholder:text-gray-400 text-sm font-semibold text-gray-800"
                  />
                </div>

                {/* Operator Selection */}
                <MultiSelectDropdown
                  label="Operator *"
                  placeholder="Select operators..."
                  selectedValues={formOperKody}
                  onChange={setFormOperKody}
                  showSelectAll={true}
                  options={operators.map((op) => ({
                    value: "U_" + op.userId.toString(),
                    label: op.oper_kod,
                    sublabel: op.name
                  }))}
                />

                {/* Status */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">
                    Target status *
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-emerald-400 outline-none transition-all cursor-pointer font-medium text-gray-700 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 border-t border-gray-100 pt-6">
                <button
                  type="submit"
                  disabled={isSubmitLoading}
                  className={`flex-1 py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:scale-[1.02] active:scale-95 transition-all font-bold border-b-2 disabled:opacity-50 ${
                    isEditMode
                      ? "bg-violet-600 from-orange-500 to-orange-600 text-white border-orange-700 shadow-orange-500/20"
                      : "bg-emerald-600 text-white shadow-emerald-500/20"
                  }`}
                >
                  {isSubmitLoading ? "Saving..." : isEditMode ? "Update target" : "Create target"}
                </button>
                {isEditMode && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-8 py-3 bg-violet-50 from-gray-100 to-gray-200 text-gray-700 rounded-xl border border-gray-300 shadow-sm hover:bg-gray-300 transition-all font-bold active:scale-95"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="mb-6 flex flex-wrap gap-4">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, company or product range..."
            className="w-full border border-gray-300 rounded-lg pl-10 pr-3 py-2 bg-violet-50 from-white to-gray-50 shadow-sm focus:shadow-md focus:border-emerald-400 outline-none transition-all text-sm font-medium"
          />
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 bg-violet-50 from-white to-gray-50 shadow-sm focus:shadow-md focus:border-emerald-400 outline-none transition-all cursor-pointer font-medium text-gray-700 text-sm"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* List */}
      <div className="grid gap-4">
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-emerald-500 border-t-transparent"></div>
            <p className="mt-2 text-gray-600 font-medium">Loading tasks...</p>
          </div>
        ) : filteredUstalenia.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 border border-gray-200 rounded-lg">
            <p className="text-gray-500">No sales targets match your filters</p>
          </div>
        ) : (
          filteredUstalenia.map((item) => (
            <div
              key={item.split_id || item.id}
              className="bg-white border border-gray-300 rounded-xl p-5 shadow-md hover:shadow-lg transition-all"
            >
              <div className="flex flex-col lg:flex-row justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <h3 className="font-bold text-lg text-slate-900">{item.nazwa}</h3>
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold border border-gray-200 bg-gray-50 text-gray-600 shadow-xs uppercase">
                      ID-{item.id}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border shadow-sm bg-violet-50 ${
                        item.status === "active"
                          ? "emerald-50 text-emerald-700 border-emerald-200"
                          : "red-50 text-red-700 border-red-200"
                      }`}
                    >
                      {item.status === "active" ? "Active" : "Inactive"}
                    </span>
                    {item.grupa_nazwa ? (
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold border border-violet-200 bg-violet-50 text-violet-800 shadow-sm">
                        Category: {item.grupa_nazwa} ({item.grupa_kod})
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold border border-violet-200 bg-violet-50 from-violet-50 to-violet-100 text-violet-700 shadow-sm">
                        Product: {item.towar_kod}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 mb-4">
                    <span className="font-semibold">
                      Period: {formatDate(item.okres_od)} — {formatDate(item.okres_do)}
                    </span>
                    <span>|</span>
                    <span>Target: {item.target_typ === "suma" ? `${item.target_wartosc.toLocaleString()} USD net` : `${item.target_wartosc} dni`}</span>
                    {isSuperAdmin ? (
                      <>
                        <span>|</span>
                        <span>
                          Operator: <strong className="text-gray-700">
                            {item.display_user
                              ? `${item.display_user.oper_kod || ""} ${item.display_user.name ? `(${item.display_user.name})` : ""}`
                              : item.assigned_users.length > 0
                                ? item.assigned_users.map(u => `${u.oper_kod || ""} ${u.name ? `(${u.name})` : ""}`).join(", ")
                                : getOperatorDisplayName(item)}
                          </strong>
                        </span>
                        <span>|</span>
                        <span>
                          Created by: <strong className="text-gray-700">{item.creator_name}</strong>
                        </span>
                      </>
                    ) : (
                      <>
                        <span>|</span>
                        <span>
                          Your target
                        </span>
                        <span>|</span>
                        <span>
                          Created by: <strong className="text-gray-700">{item.creator_name}</strong>
                        </span>
                      </>
                    )}
                  </div>

                  {/* Progress bar */}
                  <div className="mt-4">
                    <div className="flex justify-between items-end mb-1">
                      <span className="text-xs text-gray-400 font-bold uppercase tracking-wide">
                        Target progress
                      </span>
                      <span className="text-sm font-semibold text-emerald-600">
                        {item.progress.percent}% ({item.progress.current.toLocaleString()} / {item.progress.target.toLocaleString()}{" "}
                        {item.target_typ === "suma" ? "USD" : "days"})
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-3.5 border border-gray-200 shadow-inner overflow-hidden">
                      <div
                        className="bg-violet-600 from-emerald-400 to-emerald-600 h-full rounded-full transition-all duration-500 shadow-[0_1px_4px_rgba(0,0,0,0.15)]"
                        style={{ width: `${item.progress.percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {isSuperAdmin && (
                  <div className="flex lg:flex-col justify-end gap-2 shrink-0">
                    <button
                      onClick={() => handleEdit(item)}
                      className="text-xs bg-violet-50 text-violet-700 px-3.5 py-2 rounded-lg border border-violet-200 shadow-sm hover:shadow-md hover:bg-violet-100/50 transition-all font-bold active:scale-95"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(item.id, item.display_user?.userId)}
                      className="text-xs bg-red-50 text-red-700 px-3.5 py-2 rounded-lg border border-red-200 shadow-sm hover:shadow-md hover:bg-red-100/50 transition-all font-bold active:scale-95"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
