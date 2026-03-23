// 友链数据配置

export interface FriendItem {
	id: number;
	title: string;
	imgurl: string;
	desc: string;
	siteurl: string;
	tags: string[];
}

export const friendsData: FriendItem[] = [
	{
		id: 1,
		title: "GitHub",
		imgurl: "https://avatars.githubusercontent.com/u/9919?v=4&s=640",
		desc: "QJG-01 的 GitHub 主页",
		siteurl: "https://github.com/QJG-01",
		tags: ["GitHub"],
	},
	{
		id: 2,
		title: "Mizuki",
		imgurl: "https://avatars.githubusercontent.com/u/188205052?v=4&s=640",
		desc: "Mizuki 源码仓库",
		siteurl: "https://github.com/matsuzaka-yuki/Mizuki",
		tags: ["GitHub", "Mizuki"],
	},
];

export function getFriendsList(): FriendItem[] {
	return friendsData;
}

export function getShuffledFriendsList(): FriendItem[] {
	return [...friendsData];
}
