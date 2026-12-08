require "nokogiri"

module ArticleImages
  # Match complete tags, keeping comments, raw text elements and quoted attributes intact.
  ATTRIBUTES = /(?:[^"'<>]|"[^"]*"|'[^']*')*/
  MARKUP = /<!--.*?-->|<!\[CDATA\[.*?\]\]>|<(script|style|textarea|title)\b#{ATTRIBUTES}>.*?<\/\1\s*>|<[a-z][\w:-]*\b#{ATTRIBUTES}>/im

  def article_images(html, dimensions, lightbox = false)
    return html unless html.include?("<img")

    first_image = true
    html.gsub(MARKUP) do |tag|
      match = Regexp.last_match
      next tag unless tag.match?(/\A<img\b/i)
      node = Nokogiri::HTML.fragment(tag).at_css("img")
      next tag unless node
      next tag if node["class"].to_s.split.include?("emoji")

      eager = first_image && Nokogiri::HTML.fragment(match.pre_match).text.strip.length < 450
      first_image = false
      attributes = []
      # The optional legacy lightbox waits for every image before opening its gallery.
      attributes << 'loading="lazy"' unless eager || lightbox || node["loading"]
      width, height = dimensions[node["src"]]
      if width && height
        if !node["width"] && !node["height"]
          attributes << %Q(width="#{width}" height="#{height}")
        elsif !node["height"] && node["width"].to_s.match?(/\A\d+(?:px)?\z/i)
          attributes << %Q(height="#{(node["width"].to_i * height.fdiv(width)).round}")
        end
      end
      next tag if attributes.empty?
      tag.sub(/\s*\/?>\z/) { |ending| " " + attributes.join(" ") + ending }
    end
  end
end

Liquid::Template.register_filter(ArticleImages)
