#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// Branche RCTSetFatalHandler. Le bloc reçoit le texte de l’erreur fatale.
void ZikruInstallFatalHandler(void (^handler)(NSString *message));

NS_ASSUME_NONNULL_END
