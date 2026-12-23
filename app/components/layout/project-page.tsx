import type { ReactNode } from "react";

import { ShowMore } from "#app/components/ui/show-more";
import { PostRow, type PostRowData } from "#app/features/posts/components/post-row";
import { postImageHref } from "#app/features/posts/post-routes";
import type { getProjectPosts } from "#app/features/posts/public-posts.server";
import { ProjectDetail } from "#app/features/projects/components/project-detail";
import type { ProjectPageData } from "#app/features/projects/public-projects.server";

const VISIBLE_NEWS = 3;

/** A project with its linked posts, for the public page and the admin preview. */
export function ProjectPage({
  project,
  posts,
  newsAction,
}: {
  project: ProjectPageData;
  posts: Awaited<ReturnType<typeof getProjectPosts>>;
  newsAction?: ReactNode;
}) {
  return (
    <ProjectDetail
      project={project}
      newsAction={newsAction}
      news={
        posts.news.length > 0 ? (
          <div className="border-border bg-card overflow-hidden rounded-2xl border shadow-sm">
            <NewsList posts={posts.news.slice(0, VISIBLE_NEWS)} />
            {posts.news.length > VISIBLE_NEWS ? (
              <ShowMore label={`Prikaži još (${posts.news.length - VISIBLE_NEWS})`}>
                <div className="border-border border-t">
                  <NewsList posts={posts.news.slice(VISIBLE_NEWS)} />
                </div>
              </ShowMore>
            ) : null}
          </div>
        ) : null
      }
      newsPhotos={posts.photos.map((photo) => ({
        id: photo.id,
        src: postImageHref(photo.id),
        altText: photo.altText,
        title: photo.postTitle,
      }))}
    />
  );
}

function NewsList({ posts }: { posts: PostRowData[] }) {
  return (
    <ul className="divide-border divide-y">
      {posts.map((post) => (
        <li key={post.slug}>
          <PostRow post={post} />
        </li>
      ))}
    </ul>
  );
}
