import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { TaskCalendarView } from './TaskCalendarView';
import SearchableSelect from '../ui/SearchableSelect';
import AddToCalendarButton from './AddToCalendarButton';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';

// Typy
interface User {
    userId: string;
    name: string | null;
    email: string;
}

interface Task {
    id: string;
    title: string;
    description: string | null;
    status: 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'on_hold';
    priority: 'low' | 'medium' | 'high' | 'critical';
    type: string;
    due_date: string | null;
    created_at: string;
    creator_id: string;
    assigned_to_id: string;
    creator: User;
    assignee: User;
    fir_kod?: string | null;

    task_type_dict?: {
        id: number;
        name: string;
        display_name: string;
    };
    _count?: {
        comments: number;
        attachments: number;
    };
}

interface TaskComment {
    id: string;
    comment: string;
    created_at: string;
    user: {
        userId: string;
        name: string | null;
    };
}

interface Pagination {
    page: number;
    limit: number;
    total: number;
    pages: number;
}

interface TasksResponse {
    tasks: Task[];
    pagination: Pagination;
}

// Komponent potwierdzenia
const ConfirmDialog = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    message
}: {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
}) => {
    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="md">
            <p className="text-gray-600 mb-6">{message}</p>
            <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={onClose}>
                    Cancel
                </Button>
                <Button
                    variant="danger"
                    onClick={() => {
                        onConfirm();
                        onClose();
                    }}
                >
                    Delete
                </Button>
            </div>
        </Modal>
    );
};

export function Tasks({
    initialTaskId,
    onClearInitialId
}: {
    initialTaskId?: string | null,
    onClearInitialId?: () => void
}) {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [pagination, setPagination] = useState<Pagination>({
        page: 1,
        limit: 20,
        total: 0,
        pages: 0
    });
    const [currentUserId, setCurrentUserId] = useState<string>('');
    const [isSuperadmin, setIsSuperadmin] = useState<boolean>(false);

    const [viewMode, setViewMode] = useState<'list' | 'calendar'>(() => {
        const saved = localStorage.getItem('tasks_view_mode_main');
        return (saved === 'calendar' || saved === 'list') ? saved : 'list';
    });

    useEffect(() => {
        localStorage.setItem('tasks_view_mode_main', viewMode);
    }, [viewMode]);

    const [filters, setFilters] = useState({
        status: '',
        priority: '',
        type: '',
        dateFrom: '',
        dateTo: '',
        dateType: 'due_date' as 'due_date' | 'created_at',
        view: 'assigned' as 'assigned' | 'created',
        page: 1
    });

    // Modal do tworzenia/edycji zadania
    const [showTaskModal, setShowTaskModal] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [taskTypes, setTaskTypes] = useState<{ id: number, name: string, display_name: string, fir_kod_required: boolean }[]>([]);
    const [firKodOptions, setFirKodOptions] = useState<{ fir_kod: string, naz_skr: string, label: string }[]>([]);
    const [taskForm, setTaskForm] = useState({
        title: '',
        description: '',
        priority: 'medium' as Task['priority'],
        type: 'other',
        fir_kod: '',
        due_date: '',
        status: 'pending' as Task['status'],
    });

    const openCreateModal = () => {
        setEditingTask(null);
        setTaskForm({
            title: '',
            description: '',
            priority: 'medium',
            type: 'other',
            fir_kod: '',
            due_date: '',
            status: 'pending'
        });
        setShowTaskModal(true);
    };

    const openEditModal = (task: Task) => {
        setEditingTask(task);
        setTaskForm({
            title: task.title,
            description: task.description || '',
            priority: task.priority,
            type: task.type || 'other',
            fir_kod: task.fir_kod || '',
            due_date: task.due_date ? task.due_date.split('T')[0] : '',
            status: task.status,
        });
        setShowTaskModal(true);
    };

    // Wybrane zadanie do szczegółów
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [comments, setComments] = useState<TaskComment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [loadingComments, setLoadingComments] = useState(false);


    const [confirmDelete, setConfirmDelete] = useState<{
        isOpen: boolean;
        type: 'task' | 'comment';
        id: string;
        title: string;
    }>({
        isOpen: false,
        type: 'task',
        id: '',
        title: ''
    });

    // Fetch initial task if ID provided
    useEffect(() => {
        if (initialTaskId) {
            fetchTaskDetails(initialTaskId);
            onClearInitialId?.();
        }
    }, [initialTaskId]);

    const fetchTaskDetails = async (taskId: string) => {
        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                credentials: 'include'
            });
            if (response.ok) {
                const task = await response.json();
                setSelectedTask(task);
                fetchComments(taskId);
            }
        } catch (err) {
            console.error('Unable to load task details:', err);
        }
    };

    // Fetch bieżącego użytkownika i opcji fir_kod
    useEffect(() => {
        fetchCurrentUser();
        fetchTaskTypes();
        fetchFirKodOptions();
    }, []);

    const fetchFirKodOptions = async () => {
        try {
            const response = await fetch('/api/firKodList', {
                credentials: 'include'
            });
            if (response.ok) {
                const data = await response.json();
                setFirKodOptions(data);
            }
        } catch (err) {
            console.error('Unable to load companies:', err);
        }
    };

    // Fetch zadań przy zmianie filtrów lub paginacji lub widoku
    useEffect(() => {
        fetchTasks();
    }, [filters, pagination.page, viewMode]);

    // Pobierz ID bieżącego użytkownika
    const fetchCurrentUser = async () => {
        try {
            const response = await fetch('/api/user/profile', {
                credentials: 'include'
            });
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.user) {
                    setCurrentUserId(data.user.id);
                    setIsSuperadmin(data.user.superadmin || false);
                }
            }
        } catch (err) {
            console.error('Unable to load user details:', err);
        }
    };

    // Pobierz typy zadań (słownik)
    const fetchTaskTypes = async () => {
        try {
            const response = await fetch('/api/dictionaries', {
                credentials: 'include'
            });
            if (response.ok) {
                const data = await response.json();
                if (data.types) {
                    setTaskTypes(data.types);
                }
            }
        } catch (err) {
            console.error('Unable to load dictionaries:', err);
        }
    };

    // ZMIENIONE: Funkcja do czyszczenia wszystkich filtrów
    const clearAllFilters = () => {
        setFilters({
            status: '',
            priority: '',
            type: '',
            dateFrom: '',
            dateTo: '',
            dateType: 'due_date',
            view: filters.view,
            page: 1
        });
    };

    // ZMIENIONE: Sprawdzenie czy jakikolwiek filtr jest aktywny
    const isAnyFilterActive = !!(filters.status || filters.priority || filters.type || filters.dateFrom || filters.dateTo);

    // Pobierz zadania
    const fetchTasks = async () => {
        setLoading(true);
        setError(null);
        try {
            // Dodaj filtry do URL
            const queryParams = new URLSearchParams({
                page: pagination.page.toString(),
                limit: viewMode === 'calendar' ? '100' : pagination.limit.toString(),
                ...(filters.status && { status: filters.status }),
                ...(filters.priority && { priority: filters.priority }),
                ...(filters.type && { type: filters.type }),
                ...(filters.dateFrom && { startDate: filters.dateFrom }),
                ...(filters.dateTo && { endDate: filters.dateTo }),
                ...(filters.dateType && { dateType: filters.dateType })
            });

            const url = filters.view === 'created'
                ? `/api/tasks/created?${queryParams}`
                : `/api/tasks/assigned?${queryParams}`;

            const response = await fetch(url, {
                credentials: 'include'
            });

            if (!response.ok) throw new Error('Unable to load tasks');

            const data: TasksResponse = await response.json();
            setTasks(data.tasks || []);
            setPagination(data.pagination);

        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
            setTasks([]);
        } finally {
            setLoading(false);
        }
    };

    // Zapisz zadanie (tworzenie lub edycja)
    const handleSaveTask = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!taskForm.title.trim()) {
            toast.error('Title is required');
            return;
        }

        if (!taskForm.due_date) {
            toast.error('Due date is required');
            return;
        }

        const isFirKodRequired = !!taskTypes.find(t => t.name === taskForm.type)?.fir_kod_required;
        if (isFirKodRequired && !taskForm.fir_kod) {
            toast.error('Enter a company code');
            return;
        }

        try {
            const isEditing = !!editingTask;
            const url = isEditing ? `/api/tasks/${editingTask.id}` : '/api/tasks';
            const method = isEditing ? 'PUT' : 'POST';

            const payload = isEditing
                ? {
                    title: taskForm.title,
                    description: taskForm.description,
                    priority: taskForm.priority,
                    type: taskForm.type,
                    fir_kod: taskForm.fir_kod,
                    due_date: taskForm.due_date,
                    status: taskForm.status
                }
                : {
                    ...taskForm,
                    assigned_to_id: currentUserId,
                    status: taskForm.status
                };

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || `Unable to ${isEditing ? 'update' : 'create'} zadania`);
            }

            setShowTaskModal(false);
            fetchTasks();
            if (selectedTask?.id === editingTask?.id) {
                setSelectedTask(null);
            }
            toast.success(`Zadanie ${isEditing ? 'updated' : 'created'}`);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Unable to save task');
        }
    };

    // Zmień status zadania
    const handleChangeStatus = async (taskId: string, status: Task['status']) => {
        try {
            const response = await fetch(`/api/tasks/${taskId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ status })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Unable to change status');
            }

            fetchTasks();
            if (selectedTask?.id === taskId) {
                fetchComments(taskId);
            }

            const messages = {
                'in_progress': 'Task resumed',
                'completed': 'Task completed',
                'cancelled': 'Task cancelled',
                'on_hold': 'Task put on hold',
                'pending': 'Status updated'
            };
            toast.success(messages[status] || 'Status updated');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Unable to change status');
        }
    };

    // Usuń zadanie (tylko anulowane)
    const handleDeleteTask = async (taskId: string) => {
        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: 'DELETE',
                credentials: 'include'
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Unable to delete task');
            }

            fetchTasks();
            if (selectedTask?.id === taskId) {
                setSelectedTask(null);
            }
            toast.success('Task deleted');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Unable to delete');
        }
    };

    // Usuń komentarz
    const handleDeleteComment = async (commentId: string) => {
        if (!selectedTask) return;

        try {
            const response = await fetch(`/api/tasks/${selectedTask.id}/comments/${commentId}`, {
                method: 'DELETE',
                credentials: 'include'
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Unable to delete comment');
            }

            fetchComments(selectedTask.id);
            toast.success('Comment deleted');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Unable to delete comment');
        }
    };

    // Pobierz komentarze
    const fetchComments = async (taskId: string) => {
        setLoadingComments(true);
        try {
            const response = await fetch(`/api/tasks/${taskId}/comments`, {
                credentials: 'include'
            });
            if (!response.ok) throw new Error('Unable to load comments');
            const data = await response.json();
            setComments(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Unable to load comments:', err);
            setComments([]);
        } finally {
            setLoadingComments(false);
        }
    };

    // Dodaj komentarz
    const handleAddComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTask || !newComment.trim()) return;

        try {
            const response = await fetch(`/api/tasks/${selectedTask.id}/comments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ comment: newComment.trim() })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Unable to add comment');
            }

            setNewComment('');
            fetchComments(selectedTask.id);
            toast.success('Comment added');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Unable to add comment');
        }
    };

    const getStatusLabel = (status: Task['status']) => {
        switch (status) {
            case 'pending': return 'Pending';
            case 'in_progress': return 'In progress';
            case 'completed': return 'Completed';
            case 'cancelled': return 'Cancelled';
            case 'on_hold': return 'On hold';
            default: return status;
        }
    };

    return (
        <section className="p-6">
            {/* Nagłówek */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold">My tasks</h2>
                    <p className="text-sm text-gray-600 mt-1">
                        {filters.view === 'assigned' ? 'Assigned to me' : 'Created by me'}
                    </p>
                </div>

                <div className="flex gap-4 items-center flex-wrap">
                    <button
                        onClick={openCreateModal}
                        className="bg-violet-600 from-violet-600 to-violet-700 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 shadow-lg hover:shadow-violet-500/30 hover:scale-105 active:scale-95 transition-all font-bold border-b-2 border-violet-800"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        New task
                    </button>
                    <div className="flex bg-gray-200/90 p-1.5 rounded-xl shadow-inner border border-gray-300/80 backdrop-blur-sm gap-1">
                        <button
                            onClick={() => setFilters({ ...filters, view: 'assigned', page: 1 })}
                            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-300 border ${filters.view === 'assigned'
                                ? 'bg-violet-50 from-white to-gray-100 shadow-[0_4px_12px_rgba(0,0,0,0.15)] text-violet-700 border-gray-300 scale-100 ring-1 ring-black/5'
                                : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-white/50'
                                }`}
                        >
                            ASSIGNED TO ME
                        </button>
                        <button
                            onClick={() => setFilters({ ...filters, view: 'created', page: 1 })}
                            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-300 border ${filters.view === 'created'
                                ? 'bg-violet-50 from-white to-gray-100 shadow-[0_4px_12px_rgba(0,0,0,0.15)] text-violet-700 border-gray-300 scale-100 ring-1 ring-black/5'
                                : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-white/50'
                                }`}
                        >
                            CREATED BY ME
                        </button>
                    </div>

                    <div className="flex bg-gray-200/90 p-1.5 rounded-xl shadow-inner border border-gray-300/80 backdrop-blur-sm gap-1">
                        <button
                            onClick={() => setViewMode('calendar')}
                            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-300 border ${viewMode === 'calendar'
                                ? 'bg-violet-50 from-white to-gray-100 shadow-[0_4px_12px_rgba(0,0,0,0.15)] text-violet-700 border-gray-300 scale-100 ring-1 ring-black/5'
                                : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-white/50'
                                }`}
                        >
                            CALENDAR
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-300 border ${viewMode === 'list'
                                ? 'bg-violet-50 from-white to-gray-100 shadow-[0_4px_12px_rgba(0,0,0,0.15)] text-violet-700 border-gray-300 scale-100 ring-1 ring-black/5'
                                : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-white/50'
                                }`}
                        >
                            LIST
                        </button>
                    </div>

                </div>
            </div>

            {/* Główna zawartość - zależna od viewMode */}
            {viewMode === 'calendar' ? (
                <div className="min-h-[600px] h-[calc(100vh-180px)] mb-8">
                    <TaskCalendarView
                        tasks={tasks}
                        onTaskClick={(taskId) => {
                            fetchTaskDetails(taskId);
                            setViewMode('calendar');
                        }}
                        onAddTask={(date) => {
                            setEditingTask(null);
                            setTaskForm({
                                title: '',
                                description: '',
                                priority: 'medium',
                                type: 'other',
                                fir_kod: '',
                                due_date: format(date, 'yyyy-MM-dd'),
                                status: 'pending',
                            });
                            setShowTaskModal(true);
                        }}
                    />
                </div>
            ) : (
                <>
                    {/* Filtry */}
                    <div className="mb-6 flex flex-wrap gap-4">
                        <select
                            value={filters.status}
                            onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
                            className="border border-gray-300 rounded-lg px-3 py-2 bg-violet-50 from-white to-gray-50 shadow-sm focus:shadow-md focus:border-violet-400 outline-none transition-all cursor-pointer font-medium text-gray-700"
                        >
                            <option value="">All statuses</option>
                            <option value="pending">Pending</option>
                            <option value="in_progress">In progress</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                            <option value="on_hold">On hold</option>
                        </select>

                        <select
                            value={filters.priority}
                            onChange={(e) => setFilters({ ...filters, priority: e.target.value, page: 1 })}
                            className="border border-gray-300 rounded-lg px-3 py-2 bg-violet-50 from-white to-gray-50 shadow-sm focus:shadow-md focus:border-violet-400 outline-none transition-all cursor-pointer font-medium text-gray-700"
                        >
                            <option value="">All priorities</option>
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                        </select>

                        <select
                            value={filters.type}
                            onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}
                            className="border border-gray-300 rounded-lg px-3 py-2 bg-violet-50 from-white to-gray-50 shadow-sm focus:shadow-md focus:border-violet-400 outline-none transition-all cursor-pointer font-medium text-gray-700"
                        >
                            <option value="">All types</option>
                            {taskTypes.map(type => (
                                <option key={type.id} value={type.name}>
                                    {type.display_name}
                                </option>
                            ))}
                        </select>

                        {/* Filtr daty */}
                        <div className="flex items-center gap-2 border border-gray-300 rounded-lg px-3 py-1.5 bg-violet-50 from-white to-gray-50 shadow-sm">
                            <select
                                value={filters.dateType}
                                onChange={(e) => setFilters({ ...filters, dateType: e.target.value as 'due_date' | 'created_at', page: 1 })}
                                className="bg-transparent border-0 text-sm font-semibold text-gray-700 focus:ring-0 outline-none cursor-pointer pr-1"
                                title="Date type"
                            >
                                <option value="due_date">Due date</option>
                                <option value="created_at">Created</option>
                            </select>
                            <span className="text-gray-300">|</span>
                            <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                                <span>from:</span>
                                <input
                                    type="date"
                                    value={filters.dateFrom}
                                    onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value, page: 1 })}
                                    className="bg-transparent border border-gray-200 rounded px-1.5 py-0.5 text-xs text-gray-700 focus:outline-none focus:border-violet-400 cursor-pointer"
                                />
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                                <span>to:</span>
                                <input
                                    type="date"
                                    value={filters.dateTo}
                                    onChange={(e) => setFilters({ ...filters, dateTo: e.target.value, page: 1 })}
                                    className="bg-transparent border border-gray-200 rounded px-1.5 py-0.5 text-xs text-gray-700 focus:outline-none focus:border-violet-400 cursor-pointer"
                                />
                            </div>
                            {(filters.dateFrom || filters.dateTo) && (
                                <button
                                    onClick={() => setFilters({ ...filters, dateFrom: '', dateTo: '', page: 1 })}
                                    className="text-gray-400 hover:text-red-500 p-0.5 rounded transition-colors ml-0.5"
                                    title="Clear date range"
                                >
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            )}
                        </div>

                        {isAnyFilterActive && (
                            <button
                                onClick={clearAllFilters}
                                className="text-sm text-red-600 hover:text-red-700 font-bold px-3 py-2 rounded-lg hover:bg-red-50 transition-all flex items-center gap-1"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                                Clear filters
                            </button>
                        )}
                    </div>

                    {/* Lista zadań */}
                    {loading ? (
                        <div className="text-center py-12">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-violet-500 border-t-transparent"></div>
                            <p className="mt-2 text-gray-600">Loading tasks...</p>
                        </div>
                    ) : error ? (
                        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                            {error}
                        </div>
                    ) : tasks.length === 0 ? (
                        <div className="text-center py-12 bg-gray-50 rounded-lg">
                            <p className="text-gray-500">No tasks to display</p>
                        </div>
                    ) : (
                        <>
                            <div className="grid gap-4">
                                {tasks.map((task) => (
                                    <div
                                        key={task.id}
                                        className="border border-gray-300 rounded-lg p-4 shadow-md hover:shadow-lg hover:border-gray-400 transition-all cursor-pointer"
                                        onClick={() => {
                                            setSelectedTask(task);
                                            fetchComments(task.id);
                                        }}
                                    >
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-2">
                                                    <h3 className="font-semibold text-lg">{task.title}</h3>
                                                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border shadow-sm bg-violet-50 ${task.priority === 'low' ? 'from-gray-50 to-gray-100 text-gray-700 border-gray-200' :
                                                        task.priority === 'medium' ? 'from-violet-50 to-violet-100 text-violet-700 border-violet-200' :
                                                            task.priority === 'high' ? 'from-orange-50 to-orange-100 text-orange-700 border-orange-200' :
                                                                'red-50 text-red-700 border-red-200'
                                                        }`}>
                                                        {task.priority === 'low' && 'Low'}
                                                        {task.priority === 'medium' && 'Medium'}
                                                        {task.priority === 'high' && 'High'}
                                                        {task.priority === 'critical' && 'Critical'}
                                                    </span>
                                                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border shadow-sm bg-violet-50 ${task.status === 'completed' ? 'from-green-50 to-green-100 text-green-700 border-green-200' :
                                                        task.status === 'in_progress' ? 'violet-50 text-violet-700 border-violet-200' :
                                                            task.status === 'cancelled' ? 'red-50 text-red-700 border-red-200' :
                                                                task.status === 'on_hold' ? 'amber-50 text-amber-700 border-amber-200' :
                                                                    'gray-50text-gray-700 border-gray-200'
                                                        }`}>
                                                        {getStatusLabel(task.status)}
                                                    </span>
                                                    {task.task_type_dict && (
                                                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold border border-violet-200 bg-violet-50 text-violet-800 shadow-sm">
                                                            {task.task_type_dict.display_name}
                                                        </span>
                                                    )}
                                                </div>

                                                {task.description && (
                                                    <p className="text-gray-600 mb-2 line-clamp-2">{task.description}</p>
                                                )}

                                                <div className="flex items-center gap-4 text-sm text-gray-500">
                                                    <span>To: {task.assignee.name || task.assignee.email}</span>
                                                    {task.due_date && (
                                                        <span>
                                                            Due date: {format(new Date(task.due_date), 'MMM d, yyyy', { locale: enUS })}
                                                        </span>
                                                    )}
                                                    {task._count && task._count.comments > 0 && (
                                                        <span className="flex items-center gap-1">
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                                            </svg>
                                                            {task._count.comments}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Przyciski akcji */}
                                            <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                                                {task.due_date && (
                                                    <AddToCalendarButton
                                                        task={{
                                                            title: task.title,
                                                            description: task.description,
                                                            dueDate: task.due_date,
                                                        }}
                                                    />
                                                )}
                                                {(task.creator_id === currentUserId || task.assigned_to_id === currentUserId) && (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            openEditModal(task);
                                                        }}
                                                        className="text-sm bg-violet-50 text-violet-700 px-3 py-1.5 rounded-lg border border-violet-200 shadow-sm hover:shadow-md transition-all active:scale-95 font-bold"
                                                    >
                                                        Edit
                                                    </button>
                                                )}

                                                {/* Przycisk statusu - dla wszystkich NIE anulowanych zadań */}
                                                {task.status !== 'cancelled' && task.assigned_to_id === currentUserId && (
                                                    <div className="relative">
                                                        <button
                                                            className="text-sm bg-violet-600 from-green-50 to-green-100 text-green-700 px-3 py-1.5 rounded-lg border border-green-200 shadow-sm hover:shadow-md hover:from-green-100 hover:to-green-200 flex items-center gap-1 font-bold transition-all active:scale-95"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const dropdown = e.currentTarget.nextElementSibling;
                                                                if (dropdown) {
                                                                    dropdown.classList.toggle('hidden');
                                                                }
                                                            }}
                                                        >
                                                            Status
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                            </svg>
                                                        </button>

                                                        <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-300 rounded-lg shadow-lg hidden z-50">
                                                            {task.status === 'pending' && (
                                                                <>

                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleChangeStatus(task.id, 'in_progress');
                                                                            e.currentTarget.closest('.absolute')?.classList.add('hidden');
                                                                        }}
                                                                        className="w-full text-center px-4 py-2 hover:bg-gray-100 first:rounded-t-lg"
                                                                    >
                                                                        Start
                                                                    </button>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleChangeStatus(task.id, 'cancelled');
                                                                            e.currentTarget.closest('.absolute')?.classList.add('hidden');
                                                                        }}
                                                                        className="w-full text-center px-4 py-2 hover:bg-gray-100 first:rounded-t-lg"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                </>
                                                            )}

                                                            {task.status === 'in_progress' && (
                                                                <>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleChangeStatus(task.id, 'completed');
                                                                            e.currentTarget.closest('.absolute')?.classList.add('hidden');
                                                                        }}
                                                                        className="w-full text-left px-4 py-2 hover:bg-gray-100 first:rounded-t-lg"
                                                                    >
                                                                        Complete
                                                                    </button>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleChangeStatus(task.id, 'cancelled');
                                                                            e.currentTarget.closest('.absolute')?.classList.add('hidden');
                                                                        }}
                                                                        className="text-sm bg-violet-50 from-gray-50 to-gray-100 text-gray-700 px-3 py-1.5 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-all active:scale-95 font-bold"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                </>
                                                            )}

                                                            {task.status === 'on_hold' && (
                                                                <>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleChangeStatus(task.id, 'in_progress');
                                                                            e.currentTarget.closest('.absolute')?.classList.add('hidden');
                                                                        }}
                                                                        className="w-full text-left px-4 py-2 hover:bg-gray-100 first:rounded-t-lg"
                                                                    >
                                                                        Resume
                                                                    </button>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleChangeStatus(task.id, 'cancelled');
                                                                            e.currentTarget.closest('.absolute')?.classList.add('hidden');
                                                                        }}
                                                                        className="text-sm bg-violet-50 from-gray-50 to-gray-100 text-gray-700 px-3 py-1.5 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-all active:scale-95 font-bold"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                </>
                                                            )}

                                                            {task.status === 'completed' && (
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleChangeStatus(task.id, 'in_progress');
                                                                        e.currentTarget.closest('.absolute')?.classList.add('hidden');
                                                                    }}
                                                                    className="w-full text-left px-4 py-2 hover:bg-gray-100 first:rounded-t-lg last:rounded-b-lg"
                                                                >
                                                                    Resume
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Przycisk usuwania - TYLKO dla anulowanych zadań */}
                                                {task.status === 'cancelled' && task.assigned_to_id === currentUserId && (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setConfirmDelete({
                                                                isOpen: true,
                                                                type: 'task',
                                                                id: task.id,
                                                                title: task.title
                                                            });
                                                        }}
                                                        className="text-sm bg-red-50 text-red-700 px-3 py-1.5 rounded-lg border border-red-200 shadow-sm hover:shadow-md transition-all active:scale-95 font-bold"
                                                    >
                                                        Delete
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Paginacja */}
                            {pagination.pages > 1 && (
                                <div className="flex justify-center gap-2 mt-6">
                                    <button
                                        onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
                                        disabled={pagination.page === 1}
                                        className="px-4 py-1.5 border border-gray-300 rounded-lg bg-white shadow-sm hover:shadow-md hover:bg-gray-50 disabled:opacity-50 disabled:shadow-none transition-all active:scale-95 font-medium text-gray-700"
                                    >
                                        Previous
                                    </button>
                                    <span className="px-3 py-1">
                                        Page {pagination.page} of {pagination.pages}
                                    </span>
                                    <button
                                        onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
                                        disabled={pagination.page === pagination.pages}
                                        className="px-4 py-1.5 border border-gray-300 rounded-lg bg-white shadow-sm hover:shadow-md hover:bg-gray-50 disabled:opacity-50 disabled:shadow-none transition-all active:scale-95 font-medium text-gray-700"
                                    >
                                        Next
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </>
            )}

            {/* Modal tworzenia/edycji zadania */}
            <Modal
                isOpen={showTaskModal}
                onClose={() => setShowTaskModal(false)}
                title={editingTask ? 'Edit task' : 'New task'}
                maxWidth="lg"
            >
                <form onSubmit={handleSaveTask} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Title *</label>
                        <input
                            type="text"
                            value={taskForm.title}
                            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-violet-500 outline-none"
                            placeholder="Enter a title..."
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Description</label>
                        <textarea
                            value={taskForm.description}
                            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-violet-500 outline-none h-24 resize-none"
                            placeholder="Enter a description..."
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1 text-gray-700">Priority</label>
                            <select
                                value={taskForm.priority}
                                onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as Task['priority'] })}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-violet-500 outline-none bg-white"
                            >
                                <option value="low">Low</option>
                                <option value="medium">Medium</option>
                                <option value="high">High</option>
                                <option value="critical">Critical</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-1 text-gray-700">Due date *</label>
                            <input
                                type="date"
                                value={taskForm.due_date}
                                onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                                min={
                                    !isSuperadmin
                                        ? (editingTask && taskForm.due_date && new Date(taskForm.due_date) < new Date(new Date().setDate(new Date().getDate() - 3))
                                            ? taskForm.due_date
                                            : format(new Date(new Date().setDate(new Date().getDate() - 3)), 'yyyy-MM-dd'))
                                        : undefined
                                }
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-violet-500 outline-none"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Task type</label>
                        <select
                            disabled={!!editingTask}
                            value={taskForm.type}
                            onChange={(e) => setTaskForm({ ...taskForm, type: e.target.value })}
                            className={`w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-violet-500 outline-none bg-white ${editingTask ? 'opacity-50 cursor-not-allowed bg-gray-100' : ''}`}
                        >
                            {taskTypes.map(type => (
                                <option key={type.id} value={type.name}>
                                    {type.display_name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">
                            Company {taskTypes.find(t => t.name === taskForm.type)?.fir_kod_required ? <span className="text-red-500">*</span> : ''}
                        </label>
                        <SearchableSelect
                            options={firKodOptions}
                            value={taskForm.fir_kod || ''}
                            onChange={(val) => setTaskForm({ ...taskForm, fir_kod: val })}
                            required={!!taskTypes.find(t => t.name === taskForm.type)?.fir_kod_required}
                            placeholder="Select a company by code or name..."
                        />
                    </div>

                    {editingTask && (
                        <div>
                            <label className="block text-sm font-medium mb-1 text-gray-700">Status</label>
                            <select
                                value={taskForm.status}
                                onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value as Task['status'] })}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-violet-500 outline-none bg-white"
                            >
                                <option value="pending">Pending</option>
                                <option value="in_progress">In progress</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                                <option value="on_hold">On hold</option>
                            </select>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
                        <Button variant="outline" type="button" onClick={() => setShowTaskModal(false)}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            Save
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Modal szczegółów zadania */}
            <Modal
                isOpen={!!selectedTask}
                onClose={() => setSelectedTask(null)}
                title={selectedTask?.title || ''}
                maxWidth="2xl"
            >
                {selectedTask && (
                    <div className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
                        <div className="flex gap-2 mb-4 flex-wrap items-center">
                            <Badge
                                variant={
                                    selectedTask.priority === 'critical'
                                        ? 'danger'
                                        : selectedTask.priority === 'high'
                                        ? 'warning'
                                        : selectedTask.priority === 'medium'
                                        ? 'info'
                                        : 'default'
                                }
                            >
                                {selectedTask.priority === 'critical'
                                    ? 'Critical priority'
                                    : selectedTask.priority === 'high'
                                    ? 'High priority'
                                    : selectedTask.priority === 'medium'
                                    ? 'Medium priority'
                                    : 'Low priority'}
                            </Badge>

                            <Badge
                                variant={
                                    selectedTask.status === 'completed'
                                        ? 'success'
                                        : selectedTask.status === 'in_progress'
                                        ? 'info'
                                        : selectedTask.status === 'cancelled'
                                        ? 'danger'
                                        : 'default'
                                }
                            >
                                {getStatusLabel(selectedTask.status)}
                            </Badge>

                            {selectedTask.task_type_dict && (
                                <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold border border-violet-200 bg-violet-50 text-violet-800 shadow-xs">
                                    {selectedTask.task_type_dict.display_name}
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4 mb-4 text-sm bg-gray-50/50 p-4 rounded-xl border border-gray-100">
                            <div>
                                <span className="text-xs text-gray-400 block font-medium">Created by:</span>
                                <span className="font-bold text-gray-800">{selectedTask.creator?.name || selectedTask.creator?.email || '—'}</span>
                            </div>
                            <div>
                                <span className="text-xs text-gray-400 block font-medium">Assigned to:</span>
                                <span className="font-bold text-gray-800">{selectedTask.assignee?.name || selectedTask.assignee?.email || '—'}</span>
                            </div>
                            {selectedTask.due_date && (
                                <div>
                                    <span className="text-xs text-gray-400 block font-medium">Due date:</span>
                                    <span className="font-bold text-gray-800">
                                        {format(new Date(selectedTask.due_date), 'MMMM d, yyyy', { locale: enUS })}
                                    </span>
                                </div>
                            )}
                            <div>
                                <span className="text-xs text-gray-400 block font-medium">Created:</span>
                                <span className="font-bold text-gray-800">
                                    {format(new Date(selectedTask.created_at), 'MMM d, yyyy, h:mm a', { locale: enUS })}
                                </span>
                            </div>
                            <div>
                                <span className="text-xs text-gray-400 block font-medium">Task type:</span>
                                <span className="font-bold text-gray-800">
                                    {selectedTask.task_type_dict?.display_name || selectedTask.type}
                                </span>
                            </div>
                            {selectedTask.fir_kod && (
                                <div>
                                    <span className="text-xs text-gray-400 block font-medium">Company:</span>
                                    <span className="font-bold text-gray-800">
                                        {firKodOptions.find(o => o.fir_kod === selectedTask.fir_kod)?.label || selectedTask.fir_kod}
                                    </span>
                                </div>
                            )}
                        </div>

                        {selectedTask.description && (
                            <div className="mb-4">
                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Description</h4>
                                <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-200/80 whitespace-pre-wrap">
                                    {selectedTask.description}
                                </p>
                            </div>
                        )}

                        {/* Komentarze */}
                        <div className="border-t border-gray-200 pt-4">
                            <h4 className="font-bold text-sm text-gray-800 mb-3">Comments ({comments.length})</h4>

                            {loadingComments ? (
                                <p className="text-center text-gray-400 text-xs py-4 animate-pulse">Loading comments...</p>
                            ) : (
                                <div className="space-y-3 mb-4 max-h-56 overflow-y-auto">
                                    {comments.length === 0 ? (
                                        <p className="text-gray-400 text-xs text-center py-4 italic">No comments yet</p>
                                    ) : (
                                        comments.map(comment => (
                                            <div key={comment.id} className="bg-gray-50 rounded-xl p-3 border border-gray-100 relative group/comment">
                                                <div className="flex justify-between items-center mb-1">
                                                    <span className="font-bold text-xs text-gray-800">
                                                        {comment.user.name || 'User'}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[11px] text-gray-400">
                                                            {format(new Date(comment.created_at), 'MMM d, h:mm a', { locale: enUS })}
                                                        </span>

                                                        {currentUserId === comment.user.userId && (
                                                            <button
                                                                onClick={() => {
                                                                    setConfirmDelete({
                                                                        isOpen: true,
                                                                        type: 'comment',
                                                                        id: comment.id,
                                                                        title: comment.comment.substring(0, 20)
                                                                    });
                                                                }}
                                                                className="opacity-0 group-hover/comment:opacity-100 transition-opacity text-red-500 hover:text-red-700 p-1"
                                                                title="Delete comment"
                                                            >
                                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                </svg>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                <p className="text-xs text-gray-700">{comment.comment}</p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            <form onSubmit={handleAddComment} className="flex gap-2">
                                <input
                                    type="text"
                                    value={newComment}
                                    onChange={(e) => setNewComment(e.target.value)}
                                    placeholder="Add a comment..."
                                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-violet-500 outline-none"
                                />
                                <Button type="submit" size="sm" disabled={!newComment.trim()}>
                                    Send
                                </Button>
                            </form>
                        </div>

                        {/* Przyciski akcji w modalu */}
                        <div className="flex justify-between items-center border-t border-gray-200 pt-4 mt-4">
                            <div className="flex gap-2 items-center">
                                {selectedTask.due_date && (
                                    <AddToCalendarButton
                                        task={{
                                            title: selectedTask.title,
                                            description: selectedTask.description,
                                            dueDate: selectedTask.due_date,
                                        }}
                                        direction="up"
                                    />
                                )}
                            </div>

                            <div className="flex gap-2 items-center">
                                <Button variant="outline" onClick={() => setSelectedTask(null)}>
                                    Close
                                </Button>

                                {(selectedTask.creator_id === currentUserId || selectedTask.assigned_to_id === currentUserId) && (
                                    <Button
                                        variant="primary"
                                        onClick={() => {
                                            openEditModal(selectedTask);
                                            setSelectedTask(null);
                                        }}
                                    >
                                        Edit
                                    </Button>
                                )}

                                {selectedTask.status === 'cancelled' && selectedTask.assigned_to_id === currentUserId && (
                                    <Button
                                        variant="danger"
                                        onClick={() => {
                                            setConfirmDelete({
                                                isOpen: true,
                                                type: 'task',
                                                id: selectedTask.id,
                                                title: selectedTask.title
                                            });
                                        }}
                                    >
                                        Delete
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </Modal>

            <ConfirmDialog
                isOpen={confirmDelete.isOpen}
                onClose={() => setConfirmDelete({ ...confirmDelete, isOpen: false })}
                onConfirm={() => {
                    if (confirmDelete.type === 'task') {
                        handleDeleteTask(confirmDelete.id);
                    } else {
                        handleDeleteComment(confirmDelete.id);
                    }
                }}
                title={`Delete ${confirmDelete.type === 'task' ? 'task' : 'comment'}`}
                message={`Are you sure you want to delete ${confirmDelete.type === 'task' ? `zadanie "${confirmDelete.title}"` : 'this comment'}? This action cannot be undone.`}
            />
        </section>
    );
}