module BlogSeries
  class Navigation < Jekyll::Generator
    def generate(site)
      site.data.fetch("series").each do |series|
        tag = series.fetch("tag")
        posts = site.tags.fetch(tag, []).sort_by do |post|
          title = post.data.fetch("title")
          level = title[/level\s*(\d+)/i, 1]
          order = level ? level.to_i : Float::INFINITY
          [title.match?(/readme/i) ? -1 : order, post.date, post.relative_path]
        end
        posts.each_with_index do |post, index|
          ranks = post.data["series_positions"] ||= {}
          ranks[tag] = index + 1
          post.data["series_navigation"] ||= {
            "title" => series.fetch("title"), "icon" => series.fetch("icon"), "tag" => tag, "position" => index + 1,
            "total" => posts.size, "previous" => (link(posts[index - 1]) if index.positive?),
            "next" => link(posts[index + 1])
          }
        end
      end
    end

    private

    def link(post)
      { "title" => post.data["title"], "url" => post.url } if post
    end
  end
end
