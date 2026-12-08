# Format publication dates without changing the date-based permalinks or comment keys.
module KoreanDate
  def korean_date(value, format)
    date = Liquid::Utils.to_date(value)
    return value unless date

    date.to_time.getlocal("+09:00").strftime(format)
  end
end

Liquid::Template.register_filter(KoreanDate)
