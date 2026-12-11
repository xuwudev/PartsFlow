import { useEffect, useState } from "react";

type Log = {
    user_id: number;
    full_name: string;
    email?: string;
    slownik_status: string | null;
    ip_address: string | null;
    event_time: string;
};

type TaskHistory = {
    id: number;
    task_id: number;
    user_id: number;
    full_name: string;
    email?: string;
    field_name: string;
    old_value: string | null;
    new_value: string | null;
    created_at: string;
    task_title?: string;
    task_status?: string;
    task_status_id?: number;
    task_priority_id?: number;
};

// Typ dla słowników
type Dictionary = {
    id: number;
    name: string;
    displayName: string;
    sortOrder: number;
};

type Filters = {
    userId?: string;
    userName?: string;
    startDate?: string;
    endDate?: string;
};

type LogMode = 'status' | 'tasks';

export const AdminLogs = ({ onNavigate }: {
    onNavigate?: (tab: 'general' | 'customers' | 'monthObroty' | 'dayObroty' | 'groupObroty' | 'spadki' | 'tasks' | 'adminLogs' | 'adminTasks', filters?: any) => void
}) => {
    const [logs, setLogs] = useState<Log[]>([]);
    const [taskHistory, setTaskHistory] = useState<TaskHistory[]>([]);
    const [filteredLogs, setFilteredLogs] = useState<Log[]>([]);
    const [filteredTaskHistory, setFilteredTaskHistory] = useState<TaskHistory[]>([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState<Filters>({});
    const [uniqueUsers, setUniqueUsers] = useState<{ id: number; name: string }[]>([]);
    const [sortField, setSortField] = useState<string>('event_time');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
    const [logMode, setLogMode] = useState<LogMode>('status');

    // Map ID dicts
    const [statusDict, setStatusDict] = useState<Map<number, Dictionary>>(new Map());
    const [priorityDict, setPriorityDict] = useState<Map<number, Dictionary>>(new Map());

    useEffect(() => {
        fetchDictionaries();
        fetchAllUsers();
    }, []);

    useEffect(() => {
        if (logMode === 'status') {
            fetchLogs();
        } else {
            fetchTaskHistory();
        }
    }, [logMode]);

    // Get Dicts from API
    const updateUniqueUsers = (data: any[]) => {
        setUniqueUsers(prev => {
            const newUsers: { id: number; name: string }[] = [];
            data.forEach(item => {
                const id = typeof item.user_id === 'string' ? parseInt(item.user_id) : item.user_id;
                const name = item.full_name;
                if (!prev.some(u => u.id === id) && !newUsers.some(u => u.id === id)) {
                    newUsers.push({ id, name });
                }
            });
            return newUsers.length > 0 ? [...prev, ...newUsers] : prev;
        });
    };

    const fetchAllUsers = async () => {
        try {
            const response = await fetch('/api/users', {
                credentials: "include"
            });
            const data = await response.json();
            if (data.success && Array.isArray(data.users)) {
                const users = data.users.map((u: any) => ({
                    id: parseInt(u.userId),
                    name: u.name || u.email
                }));
                setUniqueUsers(users);
            }
        } catch (error) {
            console.error("Error fetching all users:", error);
        }
    };

    const fetchDictionaries = async () => {
        try {
            const response = await fetch('/api/dictionaries', {
                credentials: "include"
            });
            const data = await response.json();

            // Fast search map
            const statusMap = new Map();
            const priorityMap = new Map();

            data.statuses?.forEach((status: Dictionary) => {
                statusMap.set(status.id, status);
            });

            data.priorities?.forEach((priority: Dictionary) => {
                priorityMap.set(priority.id, priority);
            });

            setStatusDict(statusMap);
            setPriorityDict(priorityMap);
        } catch (error) {
            console.error("Error fetching dictionaries:", error);
        }
    };

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (filters.startDate) queryParams.append('startDate', filters.startDate);
            if (filters.endDate) queryParams.append('endDate', filters.endDate);
            if (filters.userId) queryParams.append('userId', filters.userId);
            if (filters.userName) queryParams.append('userName', filters.userName);

            const response = await fetch(`/api/logsInfo?${queryParams.toString()}`, {
                credentials: "include"
            });
            const data = await response.json();

            setLogs(data);
            applyFiltersAndSort(data, filters, sortField, sortDirection);
            updateUniqueUsers(data);
        } catch (error) {
            console.error("Error fetching logs:", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchTaskHistory = async () => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();

            if (filters.startDate && filters.startDate.trim() !== '') {
                queryParams.append('startDate', filters.startDate);
            }
            if (filters.endDate && filters.endDate.trim() !== '') {
                queryParams.append('endDate', filters.endDate);
            }
            if (filters.userId) {
                queryParams.append('userId', filters.userId);
            }
            if (filters.userName) {
                queryParams.append('userName', filters.userName);
            }

            console.log('Fetching with params:', queryParams.toString());

            const response = await fetch(`/api/taskHistory?${queryParams.toString()}`, {
                credentials: "include"
            });
            const data = await response.json();

            setTaskHistory(data);
            applyFiltersAndSort(data, filters, sortField, sortDirection);
            updateUniqueUsers(data);
        } catch (error) {
            console.error("Error fetching task history:", error);
        } finally {
            setLoading(false);
        }
    };

    const applyFiltersAndSort = (data: any[], currentFilters: Filters, field: string, direction: 'asc' | 'desc') => {
        let filtered = [...data];

        // Zastosuj filtry
        if (currentFilters.userId) {
            filtered = filtered.filter(item => String(item.user_id) === String(currentFilters.userId));
        }

        if (currentFilters.userName) {
            filtered = filtered.filter(item =>
                item.full_name?.toLowerCase().includes(currentFilters.userName!.toLowerCase()) ||
                item.email?.toLowerCase().includes(currentFilters.userName!.toLowerCase())
            );
        }

        // Zastosuj sortowanie
        filtered.sort((a, b) => {
            let aValue = a[field];
            let bValue = b[field];

            if (field === 'event_time' || field === 'created_at') {
                aValue = new Date(a[field]).getTime();
                bValue = new Date(b[field]).getTime();
            }

            if (typeof aValue === 'string' && typeof bValue === 'string') {
                aValue = aValue.toLowerCase();
                bValue = bValue.toLowerCase();
            }

            if (aValue < bValue) return direction === 'asc' ? -1 : 1;
            if (aValue > bValue) return direction === 'asc' ? 1 : -1;
            return 0;
        });

        if (logMode === 'status') {
            setFilteredLogs(filtered);
        } else {
            setFilteredTaskHistory(filtered);
        }
    };

    const handleFilterChange = (key: keyof Filters, value: string) => {
        const newFilters = { ...filters, [key]: value || undefined };
        setFilters(newFilters);
    };

    const handleSort = (field: string) => {
        const newDirection = field === sortField && sortDirection === 'desc' ? 'asc' : 'desc';
        setSortField(field);
        setSortDirection(newDirection);

        const currentData = logMode === 'status' ? logs : taskHistory;
        applyFiltersAndSort(currentData, filters, field, newDirection);
    };

    const handleSearch = () => {
        if (logMode === 'status') {
            fetchLogs();
        } else {
            fetchTaskHistory();
        }
    };

    const handleReset = () => {
        setFilters({});
        setSortField(logMode === 'status' ? 'event_time' : 'created_at');
        setSortDirection('desc');

        if (logMode === 'status') {
            fetchLogs();
        } else {
            fetchTaskHistory();
        }
    };

    const handleModeChange = (mode: LogMode) => {
        setLogMode(mode);
        setSortField(mode === 'status' ? 'event_time' : 'created_at');
        setSortDirection('desc');
        setFilters({});
    };

    const formatFieldName = (fieldName: string) => {
        const translations: { [key: string]: string } = {
            'status': 'Status',
            'status_id': 'Status',
            'priority': 'Priority',
            'priority_id': 'Priority',
            'assigned_to': 'Assignee',
            'assigned_to_id': 'Assignee',
            'title': 'Title',
            'description': 'Description',
            'deadline': 'Due date',
            'due_date': 'Due date',
            'created': 'Creation',
            'deleted': 'Deletion',
            'comment_deleted': 'Comment deleted'
        };
        return translations[fieldName] || fieldName;
    };

    // Funkcja do formatowania wartości z uwzględnieniem słowników
    const formatValue = (value: string | null, fieldName?: string) => {
        if (value === null || value === '') return '<empty>';

        // Sprawdź, czy to ID statusu (liczba)
        if (fieldName === 'status_id' || fieldName === 'status') {
            const numValue = parseInt(value);
            if (!isNaN(numValue) && statusDict.has(numValue)) {
                return statusDict.get(numValue)!.displayName;
            }
        }

        // Sprawdź, czy to ID priorytetu (liczba)
        if (fieldName === 'priority_id' || fieldName === 'priority') {
            const numValue = parseInt(value);
            if (!isNaN(numValue) && priorityDict.has(numValue)) {
                return priorityDict.get(numValue)!.displayName;
            }
        }

        // Tłumaczenia dla stringów
        const translations: { [key: string]: string } = {
            'pending': 'Pending',
            'in_progress': 'In progress',
            'completed': 'Completed',
            'cancelled': 'Cancelled',
            'on_hold': 'On hold',
            'deleted': 'Deleted',
            'low': 'Low',
            'medium': 'Medium',
            'high': 'High',
            'critical': 'Critical',
            'Task created': 'Task created'
        };

        return translations[value] || value;
    };

    // Funkcja do pobierania nazwy statusu zadania
    const getTaskStatusName = (statusId?: number, statusName?: string) => {
        if (statusId && statusDict.has(statusId)) {
            return statusDict.get(statusId)!.displayName;
        }
        if (statusName) {
            const translations: { [key: string]: string } = {
                'pending': 'Pending',
                'in_progress': 'In progress',
                'completed': 'Completed',
                'cancelled': 'Cancelled',
                'on_hold': 'On hold',
                'deleted': 'Deleted'
            };
            return translations[statusName] || statusName;
        }
        return '—';
    };

    if (loading) {
        return <div className="p-4 text-gray-600">Loading...</div>;
    }

    return (
        <section>
            <div className="flex justify-evenly p-4 bg-gray-200">
                <button
                    onClick={() => handleModeChange('status')}
                    className={`px-4 py-2 rounded-md transition ${logMode === 'status'
                        ? 'bg-violet-500 text-white'
                        : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                        }`}
                >
                    Activity log
                </button>
                <button
                    onClick={() => handleModeChange('tasks')}
                    className={`px-4 py-2 rounded-md transition ${logMode === 'tasks'
                        ? 'bg-violet-500 text-white'
                        : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                        }`}
                >
                    Task history
                </button>
            </div>

            <div className="p-6">
                <h2 className="text-xl font-semibold mb-4">
                    {logMode === 'status' ? 'Activity log' : 'Task history'}
                </h2>

                {/* Filtry */}
                <div className="mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            User (search)
                        </label>
                        <input
                            type="text"
                            placeholder="Name or email"
                            value={filters.userName || ''}
                            onChange={(e) => handleFilterChange('userName', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-violet-500 focus:border-violet-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Select user
                        </label>
                        <select
                            value={filters.userId || ''}
                            onChange={(e) => handleFilterChange('userId', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-violet-500 focus:border-violet-500"
                        >
                            <option value="">All users</option>
                            {uniqueUsers
                                .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                                .map(user => (
                                    <option key={user.id} value={user.id}>
                                        {user.name}
                                    </option>
                                ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Start date
                        </label>
                        <input
                            type="date"
                            value={filters.startDate || ''}
                            onChange={(e) => handleFilterChange('startDate', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-violet-500 focus:border-violet-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            End date
                        </label>
                        <input
                            type="date"
                            value={filters.endDate || ''}
                            onChange={(e) => handleFilterChange('endDate', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-violet-500 focus:border-violet-500"
                        />
                    </div>
                </div>

                {/* Przyciski akcji */}
                <div className="mb-4 flex gap-2">
                    <button
                        onClick={handleSearch}
                        className="px-4 py-2 bg-violet-500 text-white rounded-md hover:bg-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
                    >
                        Apply filter
                    </button>
                    <button
                        onClick={handleReset}
                        className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                    >
                        Clear
                    </button>
                </div>

                {/* Informacja o liczbie wpisów */}
                <div className="mb-2 text-sm text-gray-600">
                    Found {logMode === 'status' ? filteredLogs.length : filteredTaskHistory.length} entries
                </div>

                {logMode === 'status' ? (
                    // Tabela statusów (logi użytkowników)
                    <div className="overflow-x-auto rounded-lg shadow">
                        <table className="min-w-full bg-white border border-gray-200">
                            <thead className="bg-gray-100 border-b border-gray-200">
                                <tr>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('full_name')}
                                    >
                                        User {sortField === 'full_name' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('slownik_status')}
                                    >
                                        Status {sortField === 'slownik_status' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('ip_address')}
                                    >
                                        IP address {sortField === 'ip_address' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('event_time')}
                                    >
                                        Time {sortField === 'event_time' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredLogs.map((log, index) => (
                                    <tr
                                        key={`${log.user_id}-${log.event_time}-${index}`}
                                        className="border-b border-gray-100 hover:bg-gray-50 transition"
                                    >
                                        <td className="px-4 py-2">
                                            <div className="text-sm font-medium text-gray-900">
                                                {log.full_name}
                                            </div>
                                            {log.email && (
                                                <div className="text-xs text-gray-500">{log.email}</div>
                                            )}
                                        </td>

                                        <td className="px-4 py-2 text-sm">
                                            <span
                                                className={`px-2 py-1 rounded text-white text-xs ${log.slownik_status === "login"
                                                    ? "bg-green-500"
                                                    : log.slownik_status === "register"
                                                        ? "bg-violet-500"
                                                        : log.slownik_status === "logout"
                                                            ? "bg-orange-500"
                                                            : "bg-gray-400"
                                                    }`}
                                            >
                                                {log.slownik_status === "login" ? "Signed in" :
                                                    log.slownik_status === "logout" ? "Signed out" :
                                                        log.slownik_status === "register" ? "Registered" :
                                                            log.slownik_status ?? "—"}
                                            </span>
                                        </td>

                                        <td className="px-4 py-2 text-sm text-gray-700">
                                            {log.ip_address ?? "—"}
                                        </td>

                                        <td className="px-4 py-2 text-sm text-gray-700">
                                            {new Date(log.event_time).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    // Tabela historii zadań z obsługą słowników
                    <div className="overflow-x-auto rounded-lg shadow">
                        <table className="min-w-full bg-white border border-gray-200">
                            <thead className="bg-gray-100 border-b border-gray-200">
                                <tr>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('full_name')}
                                    >
                                        User {sortField === 'full_name' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('task_id')}
                                    >
                                        Task ID {sortField === 'task_id' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('field_name')}
                                    >
                                        Field {sortField === 'field_name' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                                        Previous value
                                    </th>
                                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                                        New value
                                    </th>
                                    <th
                                        className="px-4 py-2 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-200"
                                        onClick={() => handleSort('created_at')}
                                    >
                                        Time {sortField === 'created_at' && (sortDirection === 'asc' ? '↑' : '↓')}
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredTaskHistory.map((task, index) => (
                                    <tr
                                        key={`${task.id}-${index}`}
                                        className="border-b border-gray-100 hover:bg-gray-50 transition"
                                    >
                                        <td className="px-4 py-2">
                                            <div className="text-sm font-medium text-gray-900">
                                                {task.full_name}
                                            </div>
                                            {task.email && (
                                                <div className="text-xs text-gray-500">{task.email}</div>
                                            )}
                                        </td>

                                        <td className="px-4 py-2 text-sm text-gray-700">
                                            {getTaskStatusName(task.task_status_id, task.task_status) === 'Deleted' ? (
                                                <span className="text-gray-400 font-medium">#{task.task_id}</span>
                                            ) : (
                                                <button
                                                    onClick={() => onNavigate?.('adminTasks', { taskId: String(task.task_id) })}
                                                    className="text-violet-600 hover:underline font-medium"
                                                >
                                                    #{task.task_id}
                                                </button>
                                            )}
                                            {task.task_title && (
                                                <div className="text-xs text-gray-500">{task.task_title}</div>
                                            )}
                                        </td>

                                        <td className="px-4 py-2 text-sm text-gray-700">
                                            {formatFieldName(task.field_name)}
                                        </td>

                                        <td className="px-4 py-2 text-sm text-gray-700 max-w-xs truncate">
                                            {formatValue(task.old_value, task.field_name)}
                                        </td>

                                        <td className="px-4 py-2 text-sm text-gray-700 max-w-xs truncate">
                                            <span className="font-medium text-green-600">
                                                {formatValue(task.new_value, task.field_name)}
                                            </span>
                                        </td>

                                        <td className="px-4 py-2 text-sm text-gray-700">
                                            {new Date(task.created_at).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {((logMode === 'status' && filteredLogs.length === 0) ||
                    (logMode === 'tasks' && filteredTaskHistory.length === 0)) && (
                        <div className="text-center py-8 text-gray-500">
                            No entries to display
                        </div>
                    )}
            </div>
        </section>
    );
};