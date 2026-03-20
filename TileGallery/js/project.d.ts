///// <reference path="//Microsoft.WinJS.2.0/js/base.js" />

declare namespace Gallery {
    // 枚举
    export enum ProjectType {
        single = "single",
        multiple = "multiple"
    }

    export enum TileSize {
        medium = "medium",
        wide = "wide",
        large = "large"
    }

    // 图像数据项
    export class ImageItem {
        path: string;
        scale: string;
        offset: string;
        datas: any[];
        constructor(init?: { path?: string; scale?: string; offset?: string; datas?: any[] });
    }

    // 图像数据分片管理器
    export class ImageManager {
        private constructor(id: string | number);
        static init(id: string | number): ImageManager;

        length(): WinJS.Promise<number>;
        at(index: number): WinJS.Promise<ImageItem>;
        set(index: number, value: ImageItem | any): WinJS.Promise<void>;
        push(value: ImageItem | any): WinJS.Promise<void>;
        pop(): WinJS.Promise<ImageItem>;

        forEach(cb: (item: ImageItem, index: number, array: any[]) => void): WinJS.Promise<void>;
        map<U>(cb: (item: ImageItem, index: number, array: any[]) => U): WinJS.Promise<U[]>;
        filter(cb: (item: ImageItem, index: number, array: any[]) => boolean): WinJS.Promise<ImageItem[]>;
        some(cb: (item: ImageItem, index: number, array: any[]) => boolean): WinJS.Promise<boolean>;
        every(cb: (item: ImageItem, index: number, array: any[]) => boolean): WinJS.Promise<boolean>;
        reduce<T>(cb: (accumulator: T, currentValue: ImageItem, index: number, array: any[]) => T, initialValue: T): WinJS.Promise<T>;

        indexOf(value: ImageItem): WinJS.Promise<number>;
        lastIndexOf(value: ImageItem): WinJS.Promise<number>;
        includes(value: ImageItem): WinJS.Promise<boolean>;

        splice(start: number, deleteCount: number, ...items: any[]): WinJS.Promise<any[]>;
        clear(): WinJS.Promise<void>;
        toArray(): WinJS.Promise<any[]>;
        flush(): WinJS.Promise<void>;
        removeAt(index: number): WinJS.Promise<ImageItem>;

        dataFolder(): WinJS.Promise<Windows.Storage.StorageFolder>;
        indexFolder(): WinJS.Promise<Windows.Storage.StorageFolder>;
    }

    // 磁贴数据管理器
    export class TileManager {
        datas: any[];
        constructor(id: string | number);
        static init(id: string | number): TileManager;

        open(): WinJS.Promise<this>;
        save(): WinJS.Promise<void>;
    }

    // 磁贴项目基类
    export class TileProject {
        readonly id: string | number;
	name: string;
	description: string;
	backgroundColor: string;
	cycleDelay: number;
	readonly type: ProjectType;
        protected _type: ProjectType;

	constructor(id: string | number, type: ProjectType);

	getImageManager(): ImageManager;
	getTileManager(): TileManager;
	save(): WinJS.Promise<void>;

        static open(id: string | number): WinJS.Promise<TileProject>;
}

// 多磁贴项目
export class MultipleTileProject extends TileProject {
	row: number;
	column: number;
	tilesSize: TileSize[][];  // 建议类型，实际使用中可能是 any[][]

	constructor(id: string | number);
	static create(): MultipleTileProject;
	static open(id: string | number): WinJS.Promise<MultipleTileProject>;
}

// 单磁贴项目
export class SingleTileProject extends TileProject {
	constructor(id: string | number);
	static create(): SingleTileProject;
	static open(id: string | number): WinJS.Promise<SingleTileProject>;
}

// 项目管理器（静态类）
export class ProjectManager {
	private constructor();

	static getProjectList(): WinJS.Promise<string[]>;
	static getProject(id: string | number): WinJS.Promise<TileProject>;
	static removeProject(id: string | number, progress?: (progress: { status: string; value: number }) => void): WinJS.Promise<void>;

	// 按时间倒序返回所有项目ID
	static list(): WinJS.Promise<string[]>;
	static latest(): WinJS.Promise<TileProject | null>;

        // 单/多磁贴项目列表
        static getSingleProjectList(): WinJS.Promise<string[]>;
        static getMultipleProjectList(): WinJS.Promise<string[]>;
        static getRecentSingleProject(): WinJS.Promise < TileProject | null >;
        static getRecentMultipleProject(): WinJS.Promise < TileProject | null >;

        // 返回已打开的实例数组
        static getSortedSingleProjectList(): WinJS.Promise<TileProject[]>;
        static getSortedMultipleProjectList(): WinJS.Promise<TileProject[]>;
    }

// 临时项目
export class TempProject {
	readonly id: string;
	datas: any[];

	constructor(id: string | number);
	static init(id: string | number): TempProject;

	open(): WinJS.Promise<this>;
	save(): WinJS.Promise<void>;
	delete(): WinJS.Promise<void>;
}

// 临时项目管理器
export class TempProjectManager {
	private constructor();

	static create(): WinJS.Promise<TempProject>;
	static open(id: string | number): WinJS.Promise<TempProject>;
	static exists(id: string | number): WinJS.Promise<boolean>;
	static delete(id: string | number): WinJS.Promise<void>;
	static list(): WinJS.Promise<string[]>;
	static clearAll(): WinJS.Promise<void>;
	static clearOlderThan(ms: number): WinJS.Promise<void>;
}

// 磁贴变更记录
export class TileChangeRecord {
	index: number;
	changeDate: Date;
	constructor(index: number, datetime?: Date | string | number);
}

// 磁贴轮询管理器
export class TilePollManager {
	private constructor();

	static read(): WinJS.Promise<{ [id: string]: TileChangeRecord }>;
	static save(dict: { [id: string]: TileChangeRecord }): WinJS.Promise<void>;
	static set(id: string, imageIndex: number): WinJS.Promise<void>;
	static get(id: string): WinJS.Promise<TileChangeRecord | null>;
        static getElapsed(id: string): WinJS.Promise < number | null >;
        static remove(id: string): WinJS.Promise<void>;
        static clearAll(): WinJS.Promise<void>;
    }

// 处理中项目
export class ProcessingProject {
	readonly id: string;

	constructor(id: string | number);
	static init(id: string | number): ProcessingProject;
	static create(): ProcessingProject;
	static open(id: string | number): ProcessingProject;

	getProjectFolder(): WinJS.Promise<Windows.Storage.StorageFolder>;
	getDataFile(): WinJS.Promise<Windows.Storage.StorageFile>;
	getProgressFile(): WinJS.Promise<Windows.Storage.StorageFile>;

	readData(): WinJS.Promise<any>;
	writeData(obj: any): WinJS.Promise<void>;
	readProgress(): WinJS.Promise<any>;
	writeProgress(obj: any): WinJS.Promise<void>;

	delete(): WinJS.Promise<void>;
}

// 处理中项目管理器
export class ProcessingProjectManager {
	private constructor();

	static getRootFolder(): WinJS.Promise<Windows.Storage.StorageFolder>;
	static getProjectList(): WinJS.Promise<string[]>;
	static list(): WinJS.Promise<ProcessingProject[]>;
	static getLatest(): WinJS.Promise<ProcessingProject | null>;
        static remove(id: string | number): WinJS.Promise<void>;
    }

// 兼容旧代码中设置的别名
export namespace Project {
	export type MultipleProject = MultipleTileProject;
	export type SingleProject = SingleTileProject;
}
}
