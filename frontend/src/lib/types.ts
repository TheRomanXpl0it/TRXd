export interface PaginatedResponse<T> {
	success: boolean;
	data: T[];
	pagination?: {
		next?: number;
		prev?: number;
		page?: number;
		per_page?: number;
		total?: number;
		pages?: number;
	};
}

export type Badge = string;

export interface User {
	id: number;
	user_id?: number;
	name: string;
	username?: string;
	email?: string;
	image?: string;
	profileImage?: string;
	team_id?: number | null;
	role: 'User' | 'Player' | 'Admin' | 'Author';
	country?: string;
	joined_at?: string;
	solves?: Solve[]; // Stricter type
	badges?: Badge[];
	score?: number;
	total_category_challenges?: { category: string; count: number }[];
}

// The team-mode directory omits the role for non-admin readers.
export type UserListEntry = Omit<User, 'role'> & { role?: User['role'] };

export interface Team {
	id: number;
	user_id?: number;
	name: string;
	email?: string;
	country?: string;
	tags?: string[];
	members?: User[];
	solves?: Solve[]; // Stricter type
	badges?: Badge[];
	score?: number;
	role?: User['role'];
	total_category_challenges?: { category: string; count: number }[];
	created_at?: string;
	joined_at?: string;
}

interface ChallengeActivity {
	team_id: number;
	team_name: string;
	chall_id: number;
	chall_name: string;
}

export interface AdminInstance extends ChallengeActivity {
	docker_id: string;
	host: string;
	port: number;
	conn_type: string;
	expires_at: string | null;
}

export interface Submission extends ChallengeActivity {
	id: number;
	user_id?: number;
	user_name?: string;
	flag: string;
	status: 'Correct' | 'Wrong';
	first_blood: boolean;
	timestamp: string;
}

export interface Category {
	id?: number;
	name: string;
	color?: string;
}

export interface Flag {
	flag: string;
	regex: boolean;
}

export interface Challenge {
	id: number;
	name: string;
	description: string;
	category: string;
	instance_type?: 'Static' | 'Container' | 'Compose';
	score_type: 'Static' | 'Dynamic';
	points: number;
	max_points?: number;
	min_points?: number;
	initial_points?: number;
	decay?: number;
	sort_order?: number;

	// Metadata
	tags: string[];
	author_tags?: string[];
	authors: string[];
	attachments?: string[];
	difficulty?: string;
	colors?: string[];

	// Host and connection info
	host?: string;
	port?: number;
	conn_type?: 'TCP' | 'HTTP' | 'HTTPS';
	connection_info?: string;

	// Instance info
	instance: boolean;
	instance_host?: string | null;
	instance_port?: number | null;
	instance_hash_domain?: boolean;
	instance_renewable?: boolean;
	timeout?: number | null;
	// Absolute client time so a cached timeout never restarts on navigation.
	instanceExpiresAt?: number;
	image?: string;
	compose?: string;
	lifetime?: number;
	renewable?: boolean;
	hash_domain?: boolean;
	envs?: Record<string, string> | string;
	max_memory?: number;
	max_cpu?: string;

	// Solve state
	solved?: boolean;
	first_blood?: boolean;
	solves?: number;
	solves_list?: Solve[];

	// Admin fields
	hidden?: boolean;
	flags?: Flag[];
}

export interface Solve {
	id: number;
	name: string;
	timestamp: string;
	// Optional context-specific fields
	user_id?: number;
	category?: string;
	points?: number;
	first_blood?: boolean;
}

export interface BaseResponse {
	success: boolean;
	message?: string;
	error?: string;
	errors?: string[];
}

export interface PasswordResetResponse extends BaseResponse {
	new_password?: string;
}

export type SearchUsersResponse = User | User[] | { users: User[] };

export type SearchTeamsResponse = Team | Team[] | { teams: Team[] };

export interface ApiError extends BaseResponse {}
