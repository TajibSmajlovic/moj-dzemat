import { PostCard } from "#app/features/posts/components/post-card";
import { postImageHref } from "#app/features/posts/post-routes";
import type { getProjectPosts } from "#app/features/posts/public-posts.server";
import { ProjectDetail } from "#app/features/projects/components/project-detail";
import type { ProjectPageData } from "#app/features/projects/public-projects.server";

/** A project with its linked posts, for the public page and the admin preview. */
export function ProjectPage({
  project,
  posts,
}: {
  project: ProjectPageData;
  posts: Awaited<ReturnType<typeof getProjectPosts>>;
}) {
  return (
    <ProjectDetail
      project={project}
      news={
        posts.cards.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {posts.cards.map((post) => (
              <li key={post.slug} className="min-w-0">
                <PostCard post={post} />
              </li>
            ))}
          </ul>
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
