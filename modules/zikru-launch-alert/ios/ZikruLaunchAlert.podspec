Pod::Spec.new do |s|
  s.name           = 'ZikruLaunchAlert'
  s.version        = '1.0.0'
  s.summary        = 'Alerte native si Zikru ne peint pas le premier écran'
  s.description    = 'Affiche l’exception native ou JS persistée. Aucun réseau.'
  s.license        = 'UNLICENSED'
  s.author         = 'Zikru'
  s.homepage       = 'https://mohamadalhabib92.github.io/zikru/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.dependency 'React-Core'
  s.source_files   = '**/*.{h,m,swift}'
  s.public_header_files = 'ZikruLaunchFatal.h'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
