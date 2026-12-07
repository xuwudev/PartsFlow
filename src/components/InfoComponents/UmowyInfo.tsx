import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { apiClient } from "../../lib/api-client";

interface UmowaDetal {
    id: number;
    okres_od: string;
    okres_do: string;
    koszt_czastkowy: number;
    rozliczone: boolean;
}

interface UmowaProg {
    id: number;
    kwota: number | null;
    procent: number | null;
}

interface Umowa {
    id: number;
    fir_kod: string;
    typ_umowy: number;
    od: string;
    do: string;
    kto_stworzyl: string;
    data_stworzenia: string;
    creator: { name: string };
    type_dict?: { id: number, name: string, display_name: string };
    czestotliwosc?: { id: number, name: string, display_name: string, months_count: number };
    detale: UmowaDetal[];
    progi: UmowaProg[];
}

interface UmowaFreq {
    id: number;
    name: string;
    display_name: string;
    months_count: number;
}

interface FirKodItem {
    fir_kod: string;
    naz_skr: string;
    label: string;
}

interface UmowyInfoProps {
    isSuperAdmin?: boolean;
}

export const UmowyInfo = ({ isSuperAdmin }: UmowyInfoProps) => {
    const [umowy, setUmowy] = useState<Umowa[]>([]);
    const [loading, setLoading] = useState(false);

    // Firms list for selection
    const [firList, setFirList] = useState<FirKodItem[]>([]);
    const [firSearch, setFirSearch] = useState("");
    const [isFirDropdownOpen, setIsFirDropdownOpen] = useState(false);

    const [umowyTypes, setUmowyTypes] = useState<{ id: number, name: string, display_name: string }[]>([]);
    const [firLoading, setFirLoading] = useState(false);

    // Filters state
    const [filterType, setFilterType] = useState<string>("");
    const [filterSearch, setFilterSearch] = useState("");

    // Form state
    const [firKod, setFirKod] = useState("");
    const [typUmowy, setTypUmowy] = useState("");
    const [progi, setProgi] = useState<{ kwota: string, procent: string }[]>([{ kwota: "", procent: "" }]);
    const [od, setOd] = useState("");
    const [doDate, setDoDate] = useState("");
    const [okresRozliczeniowy, setOkresRozliczeniowy] = useState("");
    const [umowyFreqs, setUmowyFreqs] = useState<UmowaFreq[]>([]);

    const [isEditMode, setIsEditMode] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);

    const addProg = () => {
        setProgi([...progi, { kwota: "", procent: "" }]);
    };

    const removeProg = (index: number) => {
        if (progi.length > 1) {
            setProgi(progi.filter((_, i) => i !== index));
        } else {
            setProgi([{ kwota: "", procent: "" }]);
        }
    };

    const updateProg = (index: number, field: 'kwota' | 'procent', value: string) => {
        const newProgi = [...progi];
        newProgi[index][field] = value;
        setProgi(newProgi);
    };

    const getMonthsDiff = (start: string, end: string) => {
        if (!start || !end) return 0;

        const parseDate = (dateStr: string) => {
            const [y, m, d] = dateStr.split('-').map(Number);
            return new Date(y, m - 1, d);
        };

        const startDate = parseDate(start);
        const endDate = parseDate(end);

        const diffYear = endDate.getFullYear() - startDate.getFullYear();
        const diffMonth = endDate.getMonth() - startDate.getMonth();

        return diffYear * 12 + diffMonth;
    };

    const calculatePeriodsCount = () => {
        if (!od || !doDate || !okresRozliczeniowy) return 0;
        const months = getMonthsDiff(od, doDate);
        const freq = umowyFreqs.find(f => f.id.toString() === okresRozliczeniowy);
        if (!freq) return 0;

        return Math.max(1, Math.floor(months / freq.months_count));
    };

    const isOptionDisabled = (monthsCount: number) => {
        if (!od || !doDate) return false;
        const months = getMonthsDiff(od, doDate);
        return months < monthsCount || (months % monthsCount !== 0);
    };

    useEffect(() => {
        if (od && doDate && okresRozliczeniowy) {
            const monthsDiff = getMonthsDiff(od, doDate);
            const freq = umowyFreqs.find(f => f.id.toString() === okresRozliczeniowy);

            if (freq && (monthsDiff < freq.months_count || monthsDiff % freq.months_count !== 0)) {
                const defaultFreq = umowyFreqs.find(f => f.name === 'month');
                if (defaultFreq) setOkresRozliczeniowy(defaultFreq.id.toString());
            }
        }
    }, [od, doDate]);

    const [expandedUmowa, setExpandedUmowa] = useState<number | null>(null);

    const fetchUmowy = async () => {
        setLoading(true);
        try {
            const data = await apiClient<Umowa[]>("/api/umowy");
            setUmowy(data);
        } catch (error) {
            toast.error("Unable to load contracts");
        } finally {
            setLoading(false);
        }
    };

    const fetchFirms = async (query: string = "") => {
        setFirLoading(true);
        try {
            const url = query ? `/api/firKodList?search=${encodeURIComponent(query)}&limit=50` : "/api/firKodList?limit=50";
            const data = await apiClient<FirKodItem[]>(url);
            setFirList(data);
        } catch (error) {
            console.error("Unable to load companies", error);
        } finally {
            setFirLoading(false);
        }
    };

    const fetchUmowyTypes = async () => {
        try {
            const data = await apiClient<any[]>("/api/umowy/types");
            setUmowyTypes(data);
            if (data.length > 0 && !typUmowy) {
                setTypUmowy(data[0].id.toString());
            }
        } catch (error) {
            console.error("Error fetching umowa types", error);
        }
    };

    const fetchUmowyFrequencies = async () => {
        try {
            const data = await apiClient<UmowaFreq[]>("/api/umowy/frequencies");
            setUmowyFreqs(data);
            if (data.length > 0 && !okresRozliczeniowy) {
                const monthFreq = data.find((f: any) => f.name === 'month') || data[0];
                setOkresRozliczeniowy(monthFreq.id.toString());
            }
        } catch (error) {
            console.error("Error fetching umowa frequencies", error);
        }
    };

    useEffect(() => {
        fetchUmowy();
        fetchUmowyTypes();
        fetchUmowyFrequencies();
    }, []);

    useEffect(() => {
        const delayBounceFn = setTimeout(() => {
            fetchFirms(firSearch);
        }, 300);
        return () => clearTimeout(delayBounceFn);
    }, [firSearch]);

    const resetForm = () => {
        setFirKod("");
        setFirSearch("");
        setProgi([{ kwota: "", procent: "" }]);
        setOd("");
        setDoDate("");
        setIsEditMode(false);
        setEditingId(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        let finalFirKod = firKod;
        if (!finalFirKod && firSearch) {
            const found = firList.find(f => f.fir_kod === firSearch.trim());
            if (found) finalFirKod = found.fir_kod;
        }

        if (!finalFirKod || !od || !doDate) {
            toast.error("Select a company and complete all fields");
            return;
        }

        try {
            const url = isEditMode ? `/api/umowy/${editingId}` : "/api/umowy";
            const method = isEditMode ? "PUT" : "POST";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    fir_kod: finalFirKod,
                    typ_umowy: typUmowy,
                    progi,
                    od,
                    date_do: doDate,
                    czestotliwosc_id: okresRozliczeniowy
                }),
                credentials: "include"
            });

            if (res.ok) {
                toast.success(isEditMode ? "Contract updated" : "Contract created");
                resetForm();
                fetchUmowy();
            } else {
                const err = await res.json();
                toast.error(err.error || "Unable to save");
            }
        } catch (error) {
            toast.error("Server error");
        }
    };

    const handleEdit = (u: Umowa) => {
        setIsEditMode(true);
        setEditingId(u.id);
        setFirKod(u.fir_kod);
        setFirSearch(u.fir_kod);
        setTypUmowy(u.typ_umowy.toString());
        setOd(u.od.split('T')[0]);
        setDoDate(u.do.split('T')[0]);
        setProgi(u.progi.map(p => ({ kwota: p.kwota?.toString() || "", procent: p.procent?.toString() || "" })));

        if (u.czestotliwosc) {
            setOkresRozliczeniowy(u.czestotliwosc.id.toString());
        } else if (u.detale.length > 0) {
            const diff = getMonthsDiff(u.detale[0].okres_od, u.detale[0].okres_do);
            const foundFreq = umowyFreqs.find(f => f.months_count === diff);
            if (foundFreq) setOkresRozliczeniowy(foundFreq.id.toString());
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Are you sure you want to delete this contract?")) return;
        try {
            const res = await fetch(`/api/umowy/${id}`, {
                method: "DELETE",
                credentials: "include"
            });
            if (res.ok) {
                toast.success("Contract deleted");
                fetchUmowy();
            }
        } catch (error) {
            toast.error("Unable to delete");
        }
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString("en-US", {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const filteredUmowy = umowy.filter(u => {
        const matchesType = filterType ? u.typ_umowy.toString() === filterType : true;
        const matchesSearch = filterSearch ? (u.fir_kod.toLowerCase().includes(filterSearch.toLowerCase()) || u.creator?.name.toLowerCase().includes(filterSearch.toLowerCase())) : true;
        return matchesType && matchesSearch;
    });

    const isAnyFilterActive = filterType || filterSearch;
    const periodsCount = calculatePeriodsCount();

    const calculateBonusPercent = (koszt: number, progi: UmowaProg[]) => {
        if (!progi || progi.length === 0) return 0;
        const sorted = [...progi]
            .filter(p => p.kwota !== null && p.procent !== null)
            .sort((a, b) => (Number(b.kwota) || 0) - (Number(a.kwota) || 0));

        const match = sorted.find(p => koszt >= (Number(p.kwota) || 0));
        return match ? (Number(match.procent) || 0) : 0;
    };

    return (
        <section className="p-6">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                        {isSuperAdmin ? 'Contract management' : 'My contracts'}
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                        {isSuperAdmin ? 'Manage all contracts' : 'Your active contracts and bonuses'}
                    </p>
                </div>
                <div className="flex gap-4 items-center">
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold border border-violet-200 bg-violet-50 from-violet-50 to-violet-100 text-violet-700 shadow-sm">
                        Showing: {filteredUmowy.length} / {umowy.length}
                    </span>
                </div>
            </div>

            {/* Form Section - Tasks Style */}
            <div className="bg-white rounded-xl border border-gray-300 shadow-md overflow-hidden mb-8">
                <div className={`px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wide border-b border-gray-200 ${isEditMode ? 'bg-orange-500 text-white' : 'bg-violet-50 from-gray-50 to-gray-100 text-gray-700'}`}>
                    {isEditMode ? 'Edit contract' : 'New contract'}
                </div>
                <div className="p-6">
                    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {/* Firma Selection */}
                            <div className="flex flex-col gap-2 relative">
                                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">Customer</label>
                                <div className="relative group">
                                    <input
                                        type="text"
                                        value={firSearch}
                                        onChange={(e) => {
                                            setFirSearch(e.target.value);
                                            if (firKod) setFirKod("");
                                            setIsFirDropdownOpen(true);
                                        }}
                                        onFocus={() => setIsFirDropdownOpen(true)}
                                        placeholder="Search companies..."
                                        className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-violet-400 outline-none transition-all placeholder:text-gray-400 text-sm"
                                    />
                                    {isFirDropdownOpen && (
                                        <div className="absolute z-100 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-gray-300 rounded-lg shadow-sm animate-in fade-in slide-in-from-top-1 no-scrollbar">
                                            {firLoading ? (
                                                <div className="p-6 text-center text-xs text-gray-500">Loading...</div>
                                            ) : (
                                                <>
                                                    {firList.map(f => (
                                                        <div
                                                            key={f.fir_kod}
                                                            onClick={() => {
                                                                setFirKod(f.fir_kod);
                                                                setFirSearch(f.label);
                                                                setIsFirDropdownOpen(false);
                                                            }}
                                                            className="px-4 py-2.5 hover:bg-gray-100 cursor-pointer text-sm border-b border-gray-50 last:border-0 flex items-center justify-between text-gray-700"
                                                        >
                                                            <span className="font-bold">{f.fir_kod}</span>
                                                            <span className="text-gray-400 text-xs truncate ml-2">{f.naz_skr}</span>
                                                        </div>
                                                    ))}
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>
                                {isFirDropdownOpen && <div className="fixed inset-0 z-90" onClick={() => setIsFirDropdownOpen(false)} />}
                            </div>

                            {/* Typ Umowy */}
                            <div className="flex flex-col gap-2">
                                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">Document type</label>
                                <select
                                    value={typUmowy}
                                    onChange={(e) => setTypUmowy(e.target.value)}
                                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-violet-400 outline-none transition-all cursor-pointer font-medium text-gray-700 text-sm"
                                >
                                    {umowyTypes.map(t => (
                                        <option key={t.id} value={t.id}>{t.display_name}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Okres Rozliczeniowy */}
                            <div className="flex flex-col gap-2">
                                <div className="flex justify-between items-center mr-1">
                                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">Frequency</label>
                                    {periodsCount > 0 && <span className="text-[9px] font-semibold text-violet-600 bg-violet-50 px-2 py-0.5 rounded-md uppercase">Schedule: {periodsCount}</span>}
                                </div>
                                <select
                                    value={okresRozliczeniowy}
                                    onChange={(e) => setOkresRozliczeniowy(e.target.value)}
                                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-violet-400 outline-none transition-all cursor-pointer font-medium text-gray-700 text-sm"
                                >
                                    {umowyFreqs.map(f => (
                                        <option key={f.id} value={f.id.toString()} disabled={isOptionDisabled(f.months_count)}>
                                            {f.display_name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Dates */}
                            <div className="flex flex-col gap-2">
                                <label className="text-xs font-bold text-gray-700 uppercase ml-1 tracking-wider">Start date</label>
                                <input
                                    type="date"
                                    value={od}
                                    onChange={(e) => setOd(e.target.value)}
                                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-violet-400 outline-none transition-all text-sm font-medium text-gray-700"
                                />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-xs font-bold text-gray-700 uppercase ml-1 tracking-wider">End date</label>
                                <input
                                    type="date"
                                    value={doDate}
                                    onChange={(e) => setDoDate(e.target.value)}
                                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-violet-50 from-white to-gray-50 focus:bg-white focus:outline-none focus:shadow-md focus:border-violet-400 outline-none transition-all text-sm font-medium text-gray-700"
                                />
                            </div>

                            <div className="flex flex-col justify-end">
                                <button
                                    type="button"
                                    onClick={addProg}
                                    className="bg-violet-600 from-gray-700 to-gray-800 text-white px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:bg-gray-900 transition-all font-bold text-sm active:scale-95"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                                    </svg>
                                    Add threshold
                                </button>
                            </div>
                        </div>

                        {/* Progi Editor */}
                        {progi.length > 0 && (
                            <div className="flex flex-col gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
                                {progi.map((prog, index) => (
                                    <div key={index} className="flex gap-3 items-center animate-in fade-in duration-300">
                                        <div className="flex-1">
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={prog.kwota}
                                                onChange={(e) => updateProg(index, 'kwota', e.target.value)}
                                                placeholder="Net total"
                                                className="w-full p-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:border-violet-400 text-sm shadow-sm"
                                            />
                                        </div>
                                        <div className="w-24 relative">
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={prog.procent}
                                                onChange={(e) => updateProg(index, 'procent', e.target.value)}
                                                placeholder="%"
                                                className="w-full p-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:border-violet-400 text-sm shadow-sm pr-6"
                                            />
                                            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">%</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeProg(index)}
                                            className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex gap-3 border-t border-gray-100 pt-6">
                            <button
                                type="submit"
                                className={`flex-1 py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:scale-[1.02] active:scale-95 transition-all font-bold border-b-2 ${isEditMode ? 'bg-violet-600 from-orange-500 to-orange-600 text-white border-orange-700 shadow-orange-500/20' : 'bg-violet-600  text-white  shadow-violet-500/20'}`}
                            >
                                {isEditMode ? 'Update contract' : 'Create contract'}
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

            {/* Filters Bar - Tasks Style */}
            <div className="mb-6 flex flex-wrap gap-4">
                <div className="relative flex-1 max-w-sm">
                    <input
                        type="text"
                        value={filterSearch}
                        onChange={(e) => setFilterSearch(e.target.value)}
                        placeholder="Szukaj kontraktu (Kod firmy / handlowiec)..."
                        className="w-full border border-gray-300 rounded-lg pl-10 pr-3 py-2 bg-violet-50 from-white to-gray-50 shadow-sm focus:shadow-md focus:border-violet-400 outline-none transition-all text-sm font-medium"
                    />
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>

                <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 bg-violet-50 from-white to-gray-50 shadow-sm focus:shadow-md focus:border-violet-400 outline-none transition-all cursor-pointer font-medium text-gray-700 text-sm"
                >
                    <option value="">All types</option>
                    {umowyTypes.map(type => (
                        <option key={type.id} value={type.id.toString()}>
                            {type.display_name}
                        </option>
                    ))}
                </select>

                {isAnyFilterActive && (
                    <button
                        onClick={() => { setFilterType(""); setFilterSearch(""); }}
                        className="text-xs text-red-600 hover:text-red-700 font-bold px-3 py-2 rounded-lg hover:bg-red-50 transition-all flex items-center gap-1"
                    >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                        Clear
                    </button>
                )}
            </div>

            {/* List Section - Tasks Style */}
            <div className="grid gap-4">
                {loading ? (
                    <div className="text-center py-12">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-violet-500 border-t-transparent"></div>
                        <p className="mt-2 text-gray-600">Loading contracts...</p>
                    </div>
                ) : filteredUmowy.length === 0 ? (
                    <div className="text-center py-12 bg-gray-50 rounded-lg">
                        <p className="text-gray-500">No contracts match your filters</p>
                    </div>
                ) : (
                    filteredUmowy.map((u) => (
                        <div
                            key={u.id}
                            className={`border border-gray-300 rounded-lg p-5 shadow-md hover:shadow-lg hover:border-gray-400 transition-all cursor-pointer bg-white group ${expandedUmowa === u.id ? 'border-violet-400 ring-2 ring-violet-50' : ''}`}
                            onClick={() => setExpandedUmowa(expandedUmowa === u.id ? null : u.id)}
                        >
                            <div className="flex justify-between items-start">
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                        <h3 className="font-semibold text-lg text-slate-900">{u.fir_kod}</h3>
                                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold border border-gray-200 bg-violet-50 from-gray-50 to-gray-100 text-gray-700 shadow-sm uppercase tracking-tighter">
                                            ID-{u.id}
                                        </span>
                                        <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border shadow-sm bg-violet-50 ${u.type_dict?.name === 'bonus' ? 'from-purple-50 to-purple-100 text-purple-700 border-purple-200' : 'from-violet-50 to-violet-100 text-violet-700 border-violet-200'}`}>
                                            {u.type_dict?.display_name || 'Other'}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-6 text-sm text-gray-500">
                                        <div className="flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100 px-2 py-1 rounded-md transition-colors cursor-default">
                                            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                            <span className="font-medium tabular-nums">{formatDate(u.od)} — {formatDate(u.do)}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 opacity-80">
                                            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                                            <span className="truncate max-w-[150px] font-medium">{u.creator?.name || '---'}</span>
                                        </div>
                                        {u.detale && (
                                            <div className="flex items-center gap-1.5 text-violet-500 font-bold">
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                                                <span>{u.detale.length} x {u.czestotliwosc?.display_name || 'period'}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                                    <button
                                        onClick={() => handleEdit(u)}
                                        className="text-sm bg-violet-50  text-violet-700 px-3.5 py-1.5 rounded-lg border border-violet-200 shadow-sm hover:shadow-md transition-all active:scale-95 font-bold"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => handleDelete(u.id)}
                                        className="text-sm bg-red-50 text-red-700 px-3.5 py-1.5 rounded-lg border border-red-200 shadow-sm hover:shadow-md transition-all active:scale-95 font-bold"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>

                            {/* Details - Task Style expansion */}
                            {expandedUmowa === u.id && (
                                <div className="mt-6 pt-6 border-t border-gray-100 animate-in fade-in duration-300" onClick={(e) => e.stopPropagation()}>
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                        <div>
                                            <div className="flex items-center gap-2 mb-3">
                                                <div className="w-1 h-4 bg-purple-500 rounded-full" />
                                                <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide px-1">Bonus thresholds</div>
                                            </div>
                                            <div className="grid gap-2">
                                                {u.progi && u.progi.length > 0 ? u.progi.map((p) => (
                                                    <div key={p.id} className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 flex justify-between items-center group hover:bg-white hover:border-violet-200 transition-all shadow-sm">
                                                        <div className="flex flex-col">
                                                            <span className="text-[8px] font-semibold text-gray-400 uppercase tracking-tight">Net revenue {'>'}</span>
                                                            <span className="text-sm font-bold text-slate-700 tabular-nums">{p.kwota ? `${Number(p.kwota).toLocaleString('en-US')} USD` : '---'}</span>
                                                        </div>
                                                        <div className="bg-white border border-violet-200 text-violet-700 px-3 py-1 rounded-lg text-lg font-semibold shadow-xs">
                                                            {p.procent}%
                                                        </div>
                                                    </div>
                                                )) : (
                                                    <div className="text-xs text-gray-400 italic p-3 text-center border border-dashed rounded-xl">No thresholds</div>
                                                )}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2 mb-3">
                                                <div className="w-1 h-4 bg-violet-500 rounded-full" />
                                                <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide px-1">Settlement schedule</div>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {u.detale.map((d) => {
                                                    const percent = calculateBonusPercent(d.koszt_czastkowy, u.progi);
                                                    return (
                                                        <div key={d.id} className="group bg-white p-2 px-3 rounded-lg border border-gray-200 flex items-center justify-between hover:border-violet-400 hover:shadow-xs transition-all relative overflow-hidden">
                                                            {d.rozliczone && <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-green-500" />}
                                                            <div className="flex flex-col">
                                                                <span className="text-[9px] font-bold text-gray-400 tabular-nums">
                                                                    {formatDate(d.okres_od).split('.20')[0]} – {formatDate(d.okres_do).split('.20')[0]}
                                                                </span>
                                                                <span className="text-xs font-bold text-slate-700 tabular-nums">
                                                                    {d.koszt_czastkowy.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} <span className="text-[9px] text-gray-400 font-normal">USD</span>
                                                                </span>
                                                            </div>
                                                            <div className="flex flex-col items-end">
                                                                <span className={`text-lg font-semibold px-3 py-1 rounded-lg ${percent > 0 ? 'bg-violet-600 text-white shadow-md' : 'bg-gray-100 text-gray-400'}`}>
                                                                    {percent}%
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </section>
    );
};