require "fileutils"

# Keep bookmarked image URLs working from a single source file per image.
Jekyll::Hooks.register :site, :post_write do |site|
  assets = site.in_dest_dir("assets")
  {
    "me.png" => "img/logo2020.png",
    "logo2020_whiteCircle.png" => "img/logo2020_whiteCircle.png",
    "img/logo2020_blackCircle.png" => "logo.png"
  }.each do |legacy, original|
    FileUtils.cp(File.join(assets, original), File.join(assets, legacy))
  end
end
